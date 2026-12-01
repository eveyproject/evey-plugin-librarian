// The card of a finding, a file path, and the lines around a list.
export const css = `
.lb .intro{margin:0 0 12px;color:var(--lb-muted);max-width:92ch}
.lb .card{background:var(--lb-surface);border-radius:var(--lb-r-card);padding:14px 16px;margin:0 0 10px;border:1px solid transparent}
.lb .card.picked{border-color:color-mix(in srgb,var(--lb-accent) 45%,transparent);background:color-mix(in srgb,var(--lb-accent) 4%,var(--lb-surface))}
.lb .ghead{display:grid;grid-template-columns:auto auto minmax(0,1fr);gap:12px;align-items:start}
.lb .ghead.nop{grid-template-columns:auto minmax(0,1fr)}
.lb .poster{width:40px;height:60px;border-radius:6px;display:grid;place-items:center;flex:none;color:var(--lb-muted);background:var(--lb-raised) center/cover no-repeat}
.lb .gmain{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:flex-start;min-width:0}
.lb .gt{flex:1 1 260px;min-width:0}
.lb .ttl{font-size:16px;font-weight:650;line-height:1.3;overflow-wrap:anywhere}
.lb .ttl .yr{font-weight:400;color:var(--lb-muted);margin-left:6px}
.lb .meta{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;margin-top:5px;font-size:13px;color:var(--lb-muted)}
.lb .meta b{color:var(--lb-text);font-weight:600}
.lb .gact{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:flex-end;margin-left:auto}
.lb .foot{margin:14px 2px 0;font-size:13px;color:var(--lb-muted)}
.lb .path{display:flex;min-width:0;margin-top:2px;font:12px/1.5 var(--lb-mono);color:var(--lb-muted)}
.lb .path .dir{flex:0 9999 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lb .path .file{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lb .size{text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.lb .ract{display:flex;gap:4px;justify-content:flex-end;align-items:center}
.lb .more{display:flex;width:100%;margin:0 0 10px}
.lb .more .ic{transform:rotate(90deg)}
@media (max-width:640px){
  .lb .card{padding:12px}
  .lb .gmain{display:contents}
  .lb .gt{grid-column:-2}
  .lb .gact{grid-column:1/-1;justify-content:flex-start;margin:2px 0 0}
  .lb .gact .btn.strong,.lb .gact .state{order:-1;flex:1 1 100%}
  .lb .gact .btn.ghost{flex:1 1 0}
  .lb .path{display:block}
  .lb .path .dir{display:block}
  .lb .path .file{display:block;white-space:normal;overflow-wrap:anywhere}
}
`;
