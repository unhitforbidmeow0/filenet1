// Scoped styles mirroring the PlexOne web look (Geist, near-black, blue accent). Everything is prefixed po- so it never leaks into the panel.
export const styles = `
@import url('https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono&display=swap');
.po-root{position:relative;min-height:calc(100vh - 140px);border-radius:16px;overflow:hidden;background:#050505;color:#f5f5f5;font-family:Geist,'Helvetica Neue',sans-serif;
 background-image:radial-gradient(ellipse 60% 40% at 15% 10%,hsla(221,83%,45%,.18),transparent 70%),radial-gradient(ellipse 50% 35% at 90% 45%,hsla(262,70%,50%,.1),transparent 70%)}
.po-stars{position:absolute;inset:0;pointer-events:none;opacity:.6;background-size:420px 420px;background-image:
 radial-gradient(2px 2px at 12% 18%,rgba(255,255,255,.7),transparent),radial-gradient(2px 2px at 72% 12%,rgba(255,255,255,.5),transparent),
 radial-gradient(2px 2px at 38% 64%,rgba(255,255,255,.4),transparent),radial-gradient(2px 2px at 86% 58%,rgba(255,255,255,.6),transparent),
 radial-gradient(2px 2px at 22% 84%,rgba(255,255,255,.35),transparent),radial-gradient(2px 2px at 5% 50%,rgba(255,255,255,.4),transparent)}
.po-blue{color:#2563eb}.po-muted{color:#949494}
.po-home{position:relative;text-align:center;padding:72px 24px 80px}
.po-home-logo{width:64px;height:64px;margin:0 auto 28px;display:block}
.po-title{font-size:clamp(36px,6vw,64px);font-weight:600;letter-spacing:-.045em;line-height:1.02;margin:0}
.po-sub{max-width:560px;margin:18px auto 0;color:#949494;font-size:18px}
.po-cta{margin-top:36px;height:44px;padding:0 24px;border-radius:999px;background:#f5f5f5;color:#050505;font-weight:500;font-size:14px;border:0;cursor:pointer;transition:transform .15s}
.po-cta:active{transform:scale(.98)}.po-cta:disabled{opacity:.6;cursor:default}
.po-pill{margin:44px auto 0;width:fit-content;display:flex;gap:20px;align-items:center;padding:12px 24px;border-radius:999px;background:rgba(0,0,0,.6);font-size:14px;
 box-shadow:0 0 0 1px hsla(213,100%,58%,.7),0 0 24px -2px hsla(213,100%,58%,.45),inset 0 0 12px -4px hsla(213,100%,58%,.4)}
.po-sep{width:1px;height:20px;background:rgba(37,99,235,.7)}
.po-chat{position:relative;display:flex;flex-direction:column;height:calc(100vh - 140px);min-height:520px}
.po-header{display:flex;justify-content:space-between;align-items:center;padding:14px 20px}
.po-brand{display:flex;gap:8px;align-items:center;background:none;border:0;color:inherit;font-weight:600;font-size:15px;cursor:pointer}
.po-brand img{width:22px;height:22px}
.po-header-right{display:flex;gap:8px;align-items:center}
.po-meter{display:inline-flex;gap:8px;align-items:center;padding:6px 12px;border:1px solid #222;border-radius:999px;font-size:12.5px;font-weight:500;background:rgba(10,10,10,.8)}
.po-meter i{width:6px;height:6px;border-radius:50%;background:#2563eb;box-shadow:0 0 8px hsl(213,100%,58%)}
.po-ghost{background:none;border:1px solid transparent;color:#949494;font-size:13px;padding:6px 10px;border-radius:8px;cursor:pointer}
.po-ghost:hover{background:#141414;color:#f5f5f5}.po-ghost:disabled{opacity:0;pointer-events:none}
.po-btn{background:#2563eb;color:#fff;border:0;border-radius:8px;padding:7px 14px;font-size:13px;font-weight:500;cursor:pointer}
.po-scroll{flex:1;overflow-y:auto;position:relative}
.po-col{max-width:704px;margin:0 auto;padding:24px 20px 40px}
.po-empty{padding-top:8vh}.po-empty-logo{width:44px;height:44px;margin-bottom:24px}
.po-empty h2{font-size:32px;font-weight:600;letter-spacing:-.045em;margin:0}
.po-empty ul{list-style:none;padding:0;margin:32px 0 0;border-top:1px solid #222}
.po-empty li{border-bottom:1px solid #222}
.po-empty li button{width:100%;text-align:left;background:none;border:0;color:#949494;padding:12px 0;font-size:15px;cursor:pointer}
.po-empty li button:hover{color:#f5f5f5}
.po-user{display:flex;justify-content:flex-end;margin-bottom:28px}
.po-user div{max-width:85%;white-space:pre-wrap;border:1px solid #222;background:#141414;border-radius:20px 20px 6px 20px;padding:10px 16px;font-size:15px;line-height:1.6}
.po-assistant{display:flex;gap:14px;margin-bottom:32px}.po-mark{width:28px;height:28px;flex-shrink:0}
.po-body{min-width:0;flex:1;font-size:15px;line-height:1.65}
.po-md p{margin:0 0 12px}.po-md h4{font-size:16px;font-weight:600;margin:16px 0 8px}.po-md ul,.po-md ol{margin:0 0 12px;padding-left:22px}
.po-md code{font-family:'Geist Mono',monospace;font-size:13px;background:#141414;border:1px solid #222;border-radius:6px;padding:1px 5px}
.po-code{position:relative;margin:0 0 12px}.po-code pre{background:#0b0b0b;border:1px solid #222;border-radius:12px;padding:14px;overflow-x:auto;margin:0}
.po-code pre code{background:none;border:0;padding:0}
.po-code button{position:absolute;top:8px;right:8px;font-size:11px;background:#141414;border:1px solid #222;color:#949494;border-radius:6px;padding:3px 8px;cursor:pointer}
.po-action{display:flex;justify-content:space-between;gap:12px;font-size:13px;border:1px solid #222;border-radius:10px;padding:8px 12px;margin:6px 0;background:#0b0b0b;font-family:'Geist Mono',monospace}
.po-action span{color:#949494}.po-done span{color:#60a5fa}.po-failed span{color:#f87171}
.po-approve{border:1px solid rgba(37,99,235,.5);border-radius:14px;padding:14px;margin:0 0 24px 42px;background:#0b0b0b;font-size:14px}
.po-approve-detail{max-height:180px;overflow:auto;font-size:12px;background:#050505;border:1px solid #222;border-radius:8px;padding:10px;margin:10px 0;white-space:pre-wrap;word-break:break-all}
.po-row{display:flex;gap:8px;align-items:center}.po-between{justify-content:space-between}
.po-working{display:flex;gap:12px;align-items:center;font-size:14px}
.po-bars{display:inline-flex;gap:3px;align-items:center;height:14px}
.po-bars i{width:3px;height:14px;border-radius:2px;background:#2563eb;animation:po-bar 1.2s cubic-bezier(.37,0,.63,1) infinite both}
@keyframes po-bar{0%,100%{transform:scaleY(.28);opacity:.4}50%{transform:scaleY(1);opacity:1}}
.po-bottom{padding:0 16px 16px;position:relative}
.po-notice{max-width:704px;margin:0 auto 12px;border:1px solid rgba(37,99,235,.3);background:rgba(10,10,10,.9);border-radius:14px;padding:10px 14px;font-size:14px}
.po-composer{max-width:704px;margin:0 auto;border:1px solid #222;border-radius:22px;background:rgba(10,10,10,.9);padding:8px;transition:box-shadow .5s,border-color .5s}
.po-composer:focus-within{border-color:rgba(37,99,235,.5)}
.po-glow{border-color:transparent;box-shadow:0 0 0 1px hsla(213,100%,58%,.7),0 0 24px -2px hsla(213,100%,58%,.45)}
.po-composer textarea{width:100%;resize:none;background:transparent;border:0;outline:0;color:#f5f5f5;font:inherit;font-size:15px;padding:10px 12px;min-height:44px;max-height:190px;field-sizing:content}
.po-composer select{background:#141414;color:#d4d4d4;border:1px solid #222;border-radius:8px;font-size:12px;padding:5px 8px}
.po-send{width:32px;height:32px;border-radius:50%;background:#2563eb;color:#fff;border:0;font-size:16px;cursor:pointer}
.po-send:disabled{opacity:.25}.po-stop{background:#f5f5f5;color:#050505;font-size:11px}
.po-foot{text-align:center;font-size:11px;color:rgba(148,148,148,.7);margin:8px 0 0}
.po-modal{position:absolute;inset:0;background:rgba(0,0,0,.6);display:grid;place-items:center;z-index:5}
.po-modal-card{max-width:380px;background:#0b0b0b;border:1px solid #222;border-radius:16px;padding:20px}
.po-modal-card h3{margin:0 0 8px;font-size:18px}.po-modal-card p{font-size:14px;margin:0 0 16px}
@media (max-width:640px){.po-composer select{max-width:120px}.po-home{padding-top:48px}}
`;
