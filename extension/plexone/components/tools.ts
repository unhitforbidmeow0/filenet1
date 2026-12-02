import http from '@/api/http';

export type ToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } };

const EDIT = ['write_file', 'delete_file', 'create_folder', 'send_command'];
export const isEditTool = (name: string) => EDIT.includes(name);

function args(call: ToolCall): Record<string, string> {
    try {
        const v = JSON.parse(call.function.arguments);
        return v && typeof v === 'object' ? v : {};
    } catch {
        return {};
    }
}

/** Normalises a path inside the server root and rejects traversal. Wings also confines paths to the server. */
function safePath(p: unknown): string {
    const parts = String(p ?? '').replace(/\\/g, '/').split('/').filter((s) => s && s !== '.');
    if (parts.some((s) => s === '..')) throw new Error('invalid path');
    return '/' + parts.join('/');
}
const split = (p: string) => {
    const i = p.lastIndexOf('/');
    return { dir: p.slice(0, i) || '/', name: p.slice(i + 1) };
};

export function describeTool(call: ToolCall): string {
    const a = args(call);
    switch (call.function.name) {
        case 'list_files': return `Look in ${a.directory || '/'}`;
        case 'read_file': return `Read ${a.path}`;
        case 'write_file': return `Edit ${a.path}`;
        case 'delete_file': return `Delete ${a.path}`;
        case 'create_folder': return `Create folder ${a.path}`;
        case 'send_command': return `Run command: ${String(a.command ?? '').slice(0, 120)}`;
        default: return 'Unknown action';
    }
}

/** Runs one action through the panel's own client API, with the signed-in user's permissions. */
export async function runTool(uuid: string, call: ToolCall): Promise<string> {
    const a = args(call);
    const base = `/api/client/servers/${uuid}`;
    switch (call.function.name) {
        case 'list_files': {
            const { data } = await http.get(`${base}/files/list`, { params: { directory: safePath(a.directory) } });
            const rows = (data.data as any[]).slice(0, 200).map((f) => `${f.attributes.is_file ? '' : '[dir] '}${f.attributes.name}${f.attributes.is_file ? ` (${f.attributes.size} B)` : ''}`);
            return rows.join('\n') || '(empty)';
        }
        case 'read_file': {
            const { data } = await http.get(`${base}/files/contents`, { params: { file: safePath(a.path) }, responseType: 'text', transformResponse: (r: unknown) => r });
            const text = String(data);
            return text.length > 60000 ? '[showing the last 60000 characters]\n' + text.slice(-60000) : text;
        }
        case 'write_file': {
            if (typeof a.content !== 'string') return 'Missing content.';
            await http.post(`${base}/files/write`, a.content, { params: { file: safePath(a.path) }, headers: { 'Content-Type': 'text/plain' } });
            return 'Saved.';
        }
        case 'delete_file': {
            const p = safePath(a.path);
            if (p === '/') return 'Refused: cannot delete the server root.';
            const { dir, name } = split(p);
            await http.post(`${base}/files/delete`, { root: dir, files: [name] });
            return 'Deleted.';
        }
        case 'create_folder': {
            const { dir, name } = split(safePath(a.path));
            await http.post(`${base}/files/create-folder`, { root: dir, name });
            return 'Created.';
        }
        case 'send_command': {
            const command = String(a.command ?? '').slice(0, 500);
            if (!command) return 'Missing command.';
            await http.post(`${base}/command`, { command });
            return 'Command sent. Read logs/latest.log to see the result.';
        }
        default:
            return 'Unknown action.';
    }
}
