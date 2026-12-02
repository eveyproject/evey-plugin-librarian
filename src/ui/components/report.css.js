// The report of an action.
export const css = `
.lb .report{border-color:color-mix(in srgb,var(--lb-ok) 55%,transparent);padding:14px 16px}
.lb .report.mixed{border-color:color-mix(in srgb,var(--lb-warn) 60%,transparent)}
.lb .rhead{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px 12px;align-items:start}
.lb .rhead>.ic{margin-top:2px;color:var(--lb-ok-fg)}
.lb .report.mixed .rhead>.ic{color:var(--lb-warn-fg)}
.lb .rhead h2{font-size:15px}
.lb .rchips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.lb .rbtns{display:flex;gap:4px;align-items:center}
.lb .rlines{margin:12px 0 0;padding:0;list-style:none;border-top:1px solid var(--lb-line)}
.lb .rlines li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:2px 10px;align-items:start;padding:8px 0;border-bottom:1px solid var(--lb-line);font-size:13px}
.lb .rlines .ic,.lb .rlines .spin{margin-top:2px}
.lb .rlines .btn .ic{margin-top:0}
.lb .rlines .done .ic{color:var(--lb-ok-fg)}
.lb .rlines .skip .ic{color:var(--lb-muted)}
.lb .rlines .fail .ic{color:var(--lb-danger-fg)}
.lb .rlines .prog .spin{color:var(--lb-info-fg)}
.lb .rlines b{font-weight:600;overflow-wrap:anywhere}
.lb .rlines .why{display:block;color:var(--lb-text2);overflow-wrap:anywhere}
.lb .rlines .fail .why{color:var(--lb-danger-fg)}
.lb .rfoot{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:space-between;margin-top:10px;font-size:13px;color:var(--lb-muted)}
@media (max-width:640px){
  .lb .rhead{grid-template-columns:auto minmax(0,1fr)}
  .lb .rbtns{grid-column:1/-1;justify-content:flex-end}
}
`;
