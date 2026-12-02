import React, { useEffect, useRef, useState } from 'react';
import http from '@/api/http';
import { ServerContext } from '@/state/server';
import { styles } from './styles';
import { Markdown } from './Markdown';
import { runTool, describeTool, isEditTool, ToolCall } from './tools';

type Effort = 'low' | 'standard' | 'high';
type Mode = 'ask' | 'full' | 'chat';
type Status = { enabled: boolean; status: 'live' | 'coming_soon' | 'maintenance'; credits: number; cost: Record<Effort, number> };
type Msg =
    | { role: 'user'; content: string }
    | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
    | { role: 'tool'; tool_call_id: string; content: string };
type Action = { id: string; label: string; state: 'pending' | 'done' | 'denied' | 'failed' };

const UNREACHABLE = 'The PlexOne backend is unreachable, contact PlexScale support.';
const LOGO = '/extensions/plexone/logo.webp';
const LOGO_STILL = '/extensions/plexone/logo-still.webp';
const fmt = (n: number) => (Math.round(n * 100) / 100).toString();
const MODES: { id: Mode; label: string; note: string }[] = [
    { id: 'ask', label: 'Ask mode', note: 'Approve each action' },
    { id: 'full', label: 'Full mode', note: 'Acts without asking' },
    { id: 'chat', label: 'No edits', note: 'Chat only' },
];

export default function PlexOne() {
    const uuid = ServerContext.useStoreState((s) => s.server.data!.uuid);
    const [status, setStatus] = useState<Status | null>(null);
    const [view, setView] = useState<'home' | 'chat'>('home');

    useEffect(() => {
        http.get(`/api/client/extensions/plexone/servers/${uuid}/status`)
            .then(({ data }) => setStatus(data))
            .catch(() => setStatus({ enabled: false, status: 'live', credits: 0, cost: { low: 0.5, standard: 1, high: 2.5 } }));
    }, [uuid]);

    return (
        <div className="po-root">
            <style>{styles}</style>
            <div className="po-stars" />
            {view === 'home' || !status ? <Home status={status} onStart={() => setView('chat')} /> : <Chat uuid={uuid} status={status} setStatus={setStatus} onHome={() => setView('home')} />}
        </div>
    );
}

function Home({ status, onStart }: { status: Status | null; onStart: () => void }) {
    const label = !status ? 'Loading' : !status.enabled ? 'Unavailable' : status.status === 'coming_soon' ? 'Coming soon' : status.status === 'maintenance' ? 'Maintenance Ongoing' : 'Ask Something';
    const ready = !!status && status.enabled && status.status === 'live';
    return (
        <div className="po-home">
            <img src={LOGO_STILL} alt="" className="po-home-logo" draggable={false} />
            <h1 className="po-title">Introducing Plex<span className="po-blue">One</span></h1>
            <p className="po-sub">An inbuilt AI assistant for your game servers. Optimized for side jobs, automation, and more.</p>
            <button className="po-cta" disabled={!ready} onClick={onStart}>{label}</button>
            <div className="po-pill"><span className="po-muted">Powered by efficiency</span><span className="po-sep" /><b>GPT-6 Luna</b></div>
        </div>
    );
}

function Chat({ uuid, status, setStatus, onHome }: { uuid: string; status: Status; setStatus: (s: Status) => void; onHome: () => void }) {
    const [messages, setMessages] = useState<Msg[]>([]);
    const [actions, setActions] = useState<Record<string, Action>>({});
    const [effort, setEffort] = useState<Effort>('standard');
    const [mode, setMode] = useState<Mode>('ask');
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [approval, setApproval] = useState<{ call: ToolCall; resolve: (ok: boolean) => void } | null>(null);
    const [confirmFull, setConfirmFull] = useState(false);
    const stop = useRef(false);
    const end = useRef<HTMLDivElement>(null);

    useEffect(() => end.current?.scrollIntoView({ block: 'end' }), [messages, actions, busy, approval]);

    const ask = (call: ToolCall) => new Promise<boolean>((resolve) => setApproval({ call, resolve }));

    async function send(text: string) {
        setNotice(null);
        stop.current = false;
        let history: Msg[] = [...messages, { role: 'user', content: text }];
        setMessages(history);
        setBusy(true);
        let turn: string | null = null;
        const activeMode = mode;
        try {
            for (let step = 0; step < 9 && !stop.current; step++) {
                const { data } = await http.post(`/api/client/extensions/plexone/servers/${uuid}/chat`, { effort, mode: activeMode, turn, messages: history });
                turn = data.turn;
                setStatus({ ...status, credits: data.credits });
                if (stop.current) break;
                if (data.type === 'message') {
                    history = [...history, { role: 'assistant', content: String(data.content) }];
                    setMessages(history);
                    break;
                }
                const calls: ToolCall[] = data.calls;
                history = [...history, { role: 'assistant', content: data.content || null, tool_calls: calls }];
                setMessages(history);
                for (const call of calls) {
                    const label = describeTool(call);
                    setActions((a) => ({ ...a, [call.id]: { id: call.id, label, state: 'pending' } }));
                    let result: string;
                    let state: Action['state'] = 'done';
                    const edit = isEditTool(call.function.name);
                    if (edit && activeMode === 'chat') { result = 'Edits are disabled in No edits mode.'; state = 'denied'; }
                    else if (stop.current || (edit && activeMode === 'ask' && !(await ask(call)))) { result = 'The user declined this action.'; state = 'denied'; }
                    else {
                        try { result = await runTool(uuid, call); }
                        catch (e: any) { result = `Action failed: ${e?.response?.status === 403 ? 'you do not have permission for this' : 'panel error'}.`; state = 'failed'; }
                    }
                    setActions((a) => ({ ...a, [call.id]: { id: call.id, label, state } }));
                    history = [...history, { role: 'tool', tool_call_id: call.id, content: result }];
                }
                setMessages(history);
            }
        } catch (e: any) {
            const code = e?.response?.status;
            if (code === 402) { setStatus({ ...status, credits: e.response.data?.credits ?? 0 }); setNotice('You are out of credits for now. They refill every 24 hours.'); }
            else if (code === 403 || code === 409 || code === 422 || code === 429) setNotice(code === 429 ? 'Slow down a little and try again.' : String(e.response.data?.error ?? UNREACHABLE));
            else setNotice(UNREACHABLE);
        } finally {
            setBusy(false);
            setApproval(null);
        }
    }

    function pickMode(m: Mode) {
        if (m === 'full' && mode !== 'full') return setConfirmFull(true);
        setMode(m);
    }

    const empty = messages.length === 0;
    return (
        <div className="po-chat">
            <header className="po-header">
                <button className="po-brand" onClick={onHome}><img src={LOGO_STILL} alt="" /><span>Plex<span className="po-blue">One</span></span></button>
                <div className="po-header-right">
                    <span className="po-meter"><i />{fmt(status.credits)} credits left</span>
                    <button className="po-ghost" disabled={busy || empty} onClick={() => { setMessages([]); setActions({}); setNotice(null); }}>New chat</button>
                </div>
            </header>
            <div className="po-scroll">
                <div className="po-col">
                    {empty && <Empty onPick={send} />}
                    {messages.map((m, i) => <Bubble key={i} msg={m} actions={actions} />)}
                    {approval && (
                        <div className="po-approve">
                            <div><b>PlexOne wants to:</b> {describeTool(approval.call)}</div>
                            <pre className="po-approve-detail">{approval.call.function.arguments.slice(0, 1200)}</pre>
                            <div className="po-row">
                                <button className="po-btn" onClick={() => { approval.resolve(true); setApproval(null); }}>Approve</button>
                                <button className="po-ghost" onClick={() => { approval.resolve(false); setApproval(null); }}>Deny</button>
                            </div>
                        </div>
                    )}
                    {busy && !approval && <Working />}
                    <div ref={end} />
                </div>
            </div>
            <div className="po-bottom">
                {notice && <div className="po-notice">{notice}</div>}
                <Composer busy={busy} effort={effort} setEffort={setEffort} mode={mode} setMode={pickMode} onSend={send} onStop={() => { stop.current = true; approval?.resolve(false); }} />
                <p className="po-foot">PlexOne is AI and can make mistakes. Please double check responses.</p>
            </div>
            {confirmFull && (
                <div className="po-modal">
                    <div className="po-modal-card">
                        <h3>Turn on Full mode?</h3>
                        <p className="po-muted">PlexOne will edit files, delete files and send console commands on this server without asking each time. You can switch back at any time.</p>
                        <div className="po-row">
                            <button className="po-btn" onClick={() => { setMode('full'); setConfirmFull(false); }}>Allow</button>
                            <button className="po-ghost" onClick={() => setConfirmFull(false)}>Cancel</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

const SUGGESTIONS = ['Check my latest log for errors', 'Why is my server lagging?', 'Set up a whitelist', 'How do I enable cracked mode?'];

function Empty({ onPick }: { onPick: (t: string) => void }) {
    return (
        <div className="po-empty">
            <img src={LOGO_STILL} alt="" className="po-empty-logo" />
            <h2>What's breaking today?</h2>
            <p className="po-muted">Ask about a crash, a lag spike, or a script.</p>
            <ul>{SUGGESTIONS.map((s) => <li key={s}><button onClick={() => onPick(s)}>{s}</button></li>)}</ul>
        </div>
    );
}

function Bubble({ msg, actions }: { msg: Msg; actions: Record<string, Action> }) {
    if (msg.role === 'tool') return null;
    if (msg.role === 'user') return <div className="po-user"><div>{msg.content}</div></div>;
    return (
        <div className="po-assistant">
            <img src={LOGO_STILL} alt="" className="po-mark" />
            <div className="po-body">
                {msg.content && <Markdown text={msg.content} />}
                {msg.tool_calls?.map((c) => {
                    const a = actions[c.id];
                    return <div key={c.id} className={`po-action po-${a?.state ?? 'pending'}`}>{a?.label ?? describeTool(c)}<span>{a?.state === 'done' ? 'Done' : a?.state === 'denied' ? 'Skipped' : a?.state === 'failed' ? 'Failed' : 'Working'}</span></div>;
                })}
            </div>
        </div>
    );
}

function Working() {
    return (
        <div className="po-working">
            <img src={LOGO} alt="" className="po-mark" />
            <span className="po-bars">{[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ animationDelay: `${i * -0.12}s` }} />)}</span>
            <span className="po-muted">Working</span>
        </div>
    );
}

function Composer(p: { busy: boolean; effort: Effort; setEffort: (e: Effort) => void; mode: Mode; setMode: (m: Mode) => void; onSend: (t: string) => void; onStop: () => void }) {
    const [text, setText] = useState('');
    const submit = () => { const t = text.trim(); if (!t || p.busy) return; p.onSend(t.slice(0, 20000)); setText(''); };
    return (
        <div className={`po-composer ${p.busy ? 'po-glow' : ''}`}>
            <textarea value={text} rows={1} placeholder="Message PlexOne" aria-label="Message PlexOne" onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }} />
            <div className="po-row po-between">
                <div className="po-row">
                    <select value={p.effort} onChange={(e) => p.setEffort(e.target.value as Effort)} disabled={p.busy} aria-label="Effort">
                        <option value="low">Low</option><option value="standard">Standard</option><option value="high">High</option>
                    </select>
                    <select value={p.mode} onChange={(e) => p.setMode(e.target.value as Mode)} disabled={p.busy} aria-label="Mode">
                        {MODES.map((m) => <option key={m.id} value={m.id}>{m.label} · {m.note}</option>)}
                    </select>
                </div>
                {p.busy
                    ? <button className="po-send po-stop" onClick={p.onStop} aria-label="Stop">■</button>
                    : <button className="po-send" onClick={submit} disabled={!text.trim()} aria-label="Send">↑</button>}
            </div>
        </div>
    );
}
