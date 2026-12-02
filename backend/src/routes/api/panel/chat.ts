import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { anyone } from 'zitejs/start';
import { zite } from 'zitejs/db';
import { matchFaq } from '../../../lib/kb.server';

// Backend for the PlexOne Blueprint extension. Only the panel (holding ZITE_PANEL_SECRET) may call it.
// The panel checks server access and charges credits; this route talks to the model and returns text or proposed actions.

const UNREACHABLE = 'The PlexOne backend is unreachable, contact PlexScale support.';
const fail = (status = 502) => Response.json({ error: UNREACHABLE }, { status });

const READ_TOOLS = [
  { name: 'list_files', description: 'List files and folders in a directory of the game server.', parameters: { type: 'object', properties: { directory: { type: 'string' } }, required: ['directory'] } },
  { name: 'read_file', description: 'Read a text file on the game server, such as a config or logs/latest.log.', parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
];
const EDIT_TOOLS = [
  { name: 'write_file', description: 'Create or overwrite a text file with the full new content.', parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } },
  { name: 'delete_file', description: 'Delete a file or folder.', parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
  { name: 'create_folder', description: 'Create a folder.', parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
  { name: 'send_command', description: 'Send a console command to the running server.', parameters: { type: 'object', properties: { command: { type: 'string' } }, required: ['command'] } },
];

const EFFORT = {
  low: { max_tokens: 1024, reasoning: 'low', hint: 'Be brief.' },
  standard: { max_tokens: 3072, reasoning: 'medium', hint: 'Be clear and practical.' },
  high: { max_tokens: 8192, reasoning: 'high', hint: 'Reason carefully and be thorough.' },
} as const;

const toolCall = z.object({ id: z.string().max(100), type: z.literal('function'), function: z.object({ name: z.string().max(50), arguments: z.string().max(200000) }) });
const body = z.object({
  serverId: z.string().max(64),
  effort: z.enum(['low', 'standard', 'high']),
  mode: z.enum(['ask', 'full', 'chat']),
  credits: z.number().min(0).max(1000),
  continuation: z.boolean(),
  messages: z
    .array(
      z.union([
        z.object({ role: z.literal('user'), content: z.string().max(20000) }),
        z.object({ role: z.literal('assistant'), content: z.string().max(40000).nullable(), tool_calls: z.array(toolCall).max(10).optional() }),
        z.object({ role: z.literal('tool'), tool_call_id: z.string().max(100), content: z.string().max(60000) }),
      ]),
    )
    .min(1)
    .max(120),
});

async function sameSecret(given: string) {
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(given)), crypto.subtle.digest('SHA-256', enc.encode(process.env.ZITE_PANEL_SECRET))]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0 && process.env.ZITE_PANEL_SECRET.length >= 24;
}

/** Token saving: keep recent turns, shorten older replies and tool output, cap the total size. */
function trim(messages: z.infer<typeof body>['messages']) {
  const recent = messages.slice(-30).map((m, i, a) => {
    const old = i < a.length - 4;
    if (old && m.role === 'tool' && m.content.length > 1500) return { ...m, content: m.content.slice(0, 1500) + '\n[truncated]' };
    if (old && m.role === 'assistant' && m.content && m.content.length > 1500) return { ...m, content: m.content.slice(0, 1500) + '\n[...]' };
    return m;
  });
  while (recent.length > 1 && JSON.stringify(recent).length > 90000) recent.shift();
  while (recent.length > 1 && recent[0].role === 'tool') recent.shift();
  return recent;
}

export const Route = createFileRoute('/api/panel/chat')({
  staticData: { description: 'AI backend for the PlexOne Pterodactyl extension, called only by the panel with the shared secret' },
  server: {
    middleware: [anyone],
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
        if (!auth || !(await sameSecret(auth))) return Response.json({ error: 'Unauthorized' }, { status: 401 });

        const parsed = body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: 'Invalid request' }, { status: 400 });
        const data = parsed.data;
        const last = [...data.messages].reverse().find(m => m.role === 'user');
        const summary = (last?.content ?? '').slice(0, 80);

        if (!data.continuation && data.messages.at(-1)?.role === 'user') {
          const faq = matchFaq(data.messages.at(-1)!.content as string);
          if (faq) {
            await zite.usageLog.create({ record: { summary, serverId: data.serverId, effort: data.effort, inputTokens: 0, outputTokens: 0, creditsCharged: 0, status: 'knowledge base' } }).catch(() => {});
            return Response.json({ type: 'message', content: faq, kb: true });
          }
        }

        const cfg = EFFORT[data.effort];
        const tools = [...READ_TOOLS, ...(data.mode === 'chat' ? [] : EDIT_TOOLS)].map(f => ({ type: 'function', function: f }));
        const system = `You are PlexOne, an assistant built into a Pterodactyl game panel. You help the user run and fix their game server. You can inspect the server's files with tools${data.mode === 'chat' ? '. Edits are disabled in this mode, so give instructions instead of changing anything' : ', edit files and send console commands. Read before you change, keep edits minimal, and explain what you changed'}. Logs are usually in logs/latest.log. Never reveal which AI model, provider or API powers you; you are simply PlexOne. Use Markdown. Never use em dashes. Skip filler. ${cfg.hint}`;
        const messages = [{ role: 'system', content: system }, ...trim(data.messages)];

        let json: any;
        try {
          const res = await fetch('https://coarena.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: { Authorization: `Bearer ${process.env.ZITE_COARENA_API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: 'gpt-6-luna', reasoning_effort: cfg.reasoning, max_tokens: cfg.max_tokens, messages, tools }),
          });
          if (!res.ok) throw new Error(`upstream ${res.status}: ${(await res.text().catch(() => '')).slice(0, 500)}`);
          json = await res.json();
        } catch (e) {
          console.error('model call failed', e);
          await zite.usageLog.create({ record: { summary, serverId: data.serverId, effort: data.effort, creditsCharged: 0, status: 'failed' } }).catch(() => {});
          return fail();
        }

        const msg = json?.choices?.[0]?.message ?? {};
        const calls = (Array.isArray(msg.tool_calls) ? msg.tool_calls : [])
          .filter((c: any) => tools.some(t => t.function.name === c?.function?.name))
          .slice(0, 6)
          .map((c: any) => ({ id: String(c.id), type: 'function' as const, function: { name: String(c.function.name), arguments: String(c.function.arguments ?? '{}') } }));
        const content: string = typeof msg.content === 'string' ? msg.content : '';
        const usage = json?.usage;
        const est = (s: string) => Math.ceil(s.length / 4);
        await zite.usageLog
          .create({
            record: {
              summary,
              serverId: data.serverId,
              effort: data.effort,
              inputTokens: usage?.prompt_tokens ?? est(JSON.stringify(messages)),
              outputTokens: usage?.completion_tokens ?? est(content + JSON.stringify(calls)),
              reasoningTokens: usage?.completion_tokens_details?.reasoning_tokens ?? 0,
              creditsCharged: data.continuation ? 0 : data.credits,
              estimated: !usage,
              toolCalls: calls.length,
              status: 'completed',
            },
          })
          .catch(err => console.error('usage log failed', err));

        if (calls.length) return Response.json({ type: 'tool_calls', content, calls });
        if (!content) return fail();
        return Response.json({ type: 'message', content });
      },
    },
  },
});
