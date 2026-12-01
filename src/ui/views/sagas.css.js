// A saga: its meter and the tiles of the films it lacks.
export const css = `
.lb .prog{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:8px;font-size:13px;color:var(--lb-muted)}
.lb .segs{display:flex;flex-wrap:wrap;gap:3px}
.lb .segs i{width:22px;height:6px;border-radius:3px;background:var(--lb-control)}
.lb .segs i.own{background:var(--lb-ok)}
.lb .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px;margin-top:12px}
.lb .tile{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:2px 10px;align-items:center;padding:8px 6px 8px 8px;border-radius:10px;border:1px dashed var(--lb-control)}
.lb .tile .poster{grid-row:1/3;width:36px;height:54px}
.lb .tile .t{grid-column:2/-1;font-weight:600;line-height:1.3;overflow-wrap:anywhere;padding-right:6px}
.lb .tile .m{grid-column:2;display:flex;gap:10px;align-items:center;font-size:13px;color:var(--lb-muted)}
.lb .tile .ta{grid-column:3;min-height:32px;display:flex;align-items:center}
@media (max-width:640px){
  .lb .tiles{grid-template-columns:1fr}
}
`;
