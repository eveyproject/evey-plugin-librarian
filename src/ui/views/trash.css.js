// The trash: its summary, its list and the review of a bulk restore. One
// grid for the whole list, each row on its tracks, sized by their content:
// no locale's buttons are wider than their column.
export const css = `
.lb .tsum{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;margin:0 0 14px;padding:14px 16px;border-radius:var(--lb-r-card);background:var(--lb-surface)}
.lb .tsum .big{font-size:16px;font-weight:650}
.lb .tsum p{font-size:13px;color:var(--lb-muted);margin-top:2px}
.lb .tsum .btn{margin-left:auto}
.lb .tlist{display:grid;grid-template-columns:auto auto minmax(0,1fr) auto auto auto auto;background:var(--lb-surface);border-radius:var(--lb-r-card);overflow:hidden;margin:0 0 10px}
.lb .trow{display:grid;grid-template-columns:subgrid;grid-column:1/-1;gap:4px 14px;align-items:center;padding:10px 12px 10px 17px;min-height:60px}
.lb .trow+.trow{border-top:1px solid var(--lb-line)}
.lb .trow.picked{background:color-mix(in srgb,var(--lb-accent) 6%,transparent);box-shadow:inset 3px 0 0 var(--lb-accent)}
.lb .thead{min-height:0;padding-top:8px;padding-bottom:8px;font-size:12px;font-weight:600;color:var(--lb-muted);letter-spacing:.02em}
.lb .tfile{min-width:0}
.lb .trow .poster{width:36px;height:54px}
.lb .trow .why{display:flex;gap:5px;align-items:flex-start;margin-top:3px;font-size:12.5px;color:var(--lb-text2);overflow-wrap:anywhere}
.lb .trow .why .ic{width:13px;height:13px;flex:none;margin-top:2px;color:var(--lb-muted)}
.lb .trow .tt{font-weight:600;overflow-wrap:anywhere}
.lb .trow .sub{display:flex;flex-wrap:wrap;gap:2px 12px;align-items:center;font-size:12.5px;color:var(--lb-muted);margin-top:1px}
.lb .trow .sub span{display:inline-flex;align-items:center;gap:4px}
.lb .trow .sub .ic{width:13px;height:13px}
.lb .trow .sub .only-n{display:none}
.lb .trow .c{font-size:13px;color:var(--lb-text2);white-space:nowrap}
.lb .rv{border:1px solid var(--lb-line);border-radius:10px;overflow:hidden}
.lb .rvr{display:grid;grid-template-columns:minmax(0,1fr) auto 32px;gap:6px 14px;align-items:center;padding:9px 12px}
.lb .rvr+.rvr{border-top:1px solid var(--lb-line)}
.lb .rvr .t{font-weight:600;overflow-wrap:anywhere}
.lb .note{display:flex;gap:8px;align-items:flex-start;margin-top:14px;font-size:13px;color:var(--lb-text2)}
.lb .note .ic{margin-top:2px}
.lb .pacts{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:16px}
@media (max-width:900px){
  .lb .tlist{grid-template-columns:auto auto minmax(0,1fr) auto}
  .lb .thead{display:none}
  .lb .trow .c{display:none}
  .lb .trow .sub .only-n{display:inline-flex}
  .lb .trow .ract{grid-column:3/-1;justify-content:flex-start;flex-wrap:wrap}
}
@media (max-width:640px){
  .lb .tsum .btn{margin-left:0;width:100%}
  .lb .pacts .btn{flex:1 1 auto}
  .lb .trow{align-items:start}
  .lb .trow .ckl{margin-top:-4px}
}
`;
