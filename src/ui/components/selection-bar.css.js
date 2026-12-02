// The selection bar. Only an active bar sticks to the top of the frame,
// which scrolls by itself: idle, it has nothing to keep in reach.
export const css = `
.lb .selbar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;min-height:52px;padding:7px 12px 7px 17px;margin:0 0 12px;
  border-radius:var(--lb-r-card);background:var(--lb-surface);border:1px solid var(--lb-line)}
.lb .selbar .sum{color:var(--lb-muted)}
.lb .selbar .acts{display:flex;flex-wrap:wrap;gap:8px;margin-left:auto;align-items:center}
.lb .selbar.on{position:sticky;top:8px;z-index:5;background:color-mix(in srgb,var(--lb-accent) 13%,var(--lb-raised));border-color:color-mix(in srgb,var(--lb-accent) 55%,transparent);box-shadow:var(--lb-shadow)}
.lb .selbar.on .sum{color:var(--lb-text)}
@media (max-width:640px){
  .lb .selbar{padding:6px 8px 8px 13px}
  .lb .selbar .acts{width:100%;margin-left:0}
  .lb .selbar .acts .btn{flex:1 1 auto}
  .lb .selbar .sum.idle{display:none}
  .lb .selbar .sum{flex:1 1 0;min-width:0}
  .lb .selbar .clearsel{margin-left:auto;padding:8px;min-width:40px}
  .lb .selbar .clearsel .lbl{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
}
`;
