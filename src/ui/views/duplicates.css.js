// The copies of one film. One grid for the whole list, each row on its
// tracks: the badges share the width of the widest ("1080p"), the sizes
// line up whatever buttons each row has.
export const css = `
.lb .copies{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;margin-top:12px;border:1px solid var(--lb-line);border-radius:10px;overflow:hidden}
.lb .copy{display:grid;grid-template-columns:subgrid;grid-column:1/-1;gap:4px 14px;align-items:center;padding:9px 12px;min-height:56px}
.lb .copy+.copy{border-top:1px solid var(--lb-line)}
.lb .copy.best{background:color-mix(in srgb,var(--lb-ok) 9%,transparent);box-shadow:inset 3px 0 0 var(--lb-ok)}
.lb .gnote{display:flex;gap:8px;align-items:flex-start;margin:12px 0 0;font-size:13px;line-height:1.5;color:var(--lb-muted)}
.lb .gnote .ic{flex:none;margin-top:2px}
.lb .gnote+.copies{margin-top:10px}
.lb .res .ic{width:14px;height:14px}
.lb .cinfo{min-width:0}
.lb .cline{display:flex;flex-wrap:wrap;gap:2px 10px;align-items:center;font-weight:500}
.lb .q{display:flex;flex-wrap:wrap;gap:0 5px}
.lb .q span{white-space:nowrap}
.lb .rowmsg{grid-column:2/-1;display:flex;gap:6px;align-items:flex-start;font-size:13px;color:var(--lb-warn-fg)}
.lb .rowmsg .ic{margin-top:2px}
.lb .tag{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:700;color:var(--lb-ok-fg)}
.lb .tag .ic{width:13px;height:13px}
.lb .res{display:grid;place-items:center;min-width:44px;height:24px;padding:0 8px;white-space:nowrap;font-variant-numeric:tabular-nums;line-height:1;border-radius:var(--lb-r-chip);font-size:12px;font-weight:700;letter-spacing:.01em;border:1px solid transparent}
.lb .res.r4{background:var(--lb-text);color:var(--lb-surface)}
.lb .res.r3{background:color-mix(in srgb,var(--lb-text) 26%,transparent)}
.lb .res.r2{background:color-mix(in srgb,var(--lb-text) 10%,transparent)}
.lb .res.r1{border-color:var(--lb-control);color:var(--lb-muted)}
@media (max-width:900px){
  .lb .copies{grid-template-columns:auto minmax(0,1fr) auto}
  .lb .copy .ract{grid-column:2/-1;justify-content:flex-start;margin-left:-10px;flex-wrap:wrap}
}
@media (max-width:640px){
  .lb .copy .ract{grid-column:1/-1;margin-left:-6px}
  .lb .copy .ract .btn{padding:8px}
}
`;
