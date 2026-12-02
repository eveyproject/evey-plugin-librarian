// The page itself and what every component leans on: type, icons, focus.
export const css = `
html,body{margin:0}
.lb{max-width:1120px;color:var(--lb-text);font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-text-size-adjust:100%}
.lb *{box-sizing:border-box}
.lb h2,.lb h3,.lb p{margin:0}
.lb [hidden]{display:none!important}
.lb .ic{flex:none;width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
.lb .ic.l{width:20px;height:20px}
.lb .ic.xl{width:32px;height:32px;stroke-width:1.5}
.lb .muted{color:var(--lb-muted)}
.lb .num{font-variant-numeric:tabular-nums}
.lb .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.lb :focus-visible{outline:2px solid var(--lb-accent);outline-offset:2px}
.lb .stale{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center;margin:0 0 12px;font-size:13px;color:var(--lb-warn-fg)}
.lb code{font:12px/1.5 var(--lb-mono);color:var(--lb-text2);background:var(--lb-raised);padding:2px 8px;border-radius:6px;overflow-wrap:anywhere}
@media (prefers-reduced-motion:reduce){.lb *,.lb *::before{animation:none!important;transition:none!important}}
`;
