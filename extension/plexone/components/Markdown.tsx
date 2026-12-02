import React, { useState } from 'react';

// Small, safe Markdown renderer: everything is rendered as React text, never as raw HTML.
type Block = { kind: 'code'; lang: string; text: string } | { kind: 'h'; text: string } | { kind: 'ul' | 'ol'; items: string[] } | { kind: 'p'; text: string };

function parse(src: string): Block[] {
    const lines = src.replace(/\r/g, '').split('\n');
    const out: Block[] = [];
    for (let i = 0; i < lines.length; ) {
        const l = lines[i];
        const fence = l.match(/^```(\w*)/);
        if (fence) {
            const buf: string[] = [];
            i++;
            while (i < lines.length && !lines[i].startsWith('```')) buf.push(lines[i++]);
            i++;
            out.push({ kind: 'code', lang: fence[1], text: buf.join('\n') });
        } else if (/^#{1,6}\s/.test(l)) { out.push({ kind: 'h', text: l.replace(/^#+\s/, '') }); i++; }
        else if (/^\s*[-*]\s/.test(l)) { const items: string[] = []; while (i < lines.length && /^\s*[-*]\s/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s/, '')); out.push({ kind: 'ul', items }); }
        else if (/^\s*\d+\.\s/.test(l)) { const items: string[] = []; while (i < lines.length && /^\s*\d+\.\s/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+\.\s/, '')); out.push({ kind: 'ol', items }); }
        else if (!l.trim()) i++;
        else { const buf: string[] = []; while (i < lines.length && lines[i].trim() && !/^(```|#{1,6}\s|\s*[-*]\s|\s*\d+\.\s)/.test(lines[i])) buf.push(lines[i++]); out.push({ kind: 'p', text: buf.join(' ') }); }
    }
    return out;
}

function Inline({ text }: { text: string }) {
    const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return <>{parts.map((p, i) => p.startsWith('`') && p.endsWith('`') && p.length > 1 ? <code key={i}>{p.slice(1, -1)}</code>
        : p.startsWith('**') && p.endsWith('**') && p.length > 3 ? <strong key={i}>{p.slice(2, -2)}</strong>
        : p.startsWith('*') && p.endsWith('*') && p.length > 2 ? <em key={i}>{p.slice(1, -1)}</em> : <React.Fragment key={i}>{p}</React.Fragment>)}</>;
}

function Code({ text }: { text: string }) {
    const [copied, setCopied] = useState(false);
    return (
        <div className="po-code">
            <button onClick={() => navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); })}>{copied ? 'Copied' : 'Copy'}</button>
            <pre><code>{text}</code></pre>
        </div>
    );
}

export function Markdown({ text }: { text: string }) {
    return (
        <div className="po-md">
            {parse(text).map((b, i) => b.kind === 'code' ? <Code key={i} text={b.text} />
                : b.kind === 'h' ? <h4 key={i}><Inline text={b.text} /></h4>
                : b.kind === 'ul' ? <ul key={i}>{b.items.map((t, j) => <li key={j}><Inline text={t} /></li>)}</ul>
                : b.kind === 'ol' ? <ol key={i}>{b.items.map((t, j) => <li key={j}><Inline text={t} /></li>)}</ol>
                : <p key={i}><Inline text={b.text} /></p>)}
        </div>
    );
}
