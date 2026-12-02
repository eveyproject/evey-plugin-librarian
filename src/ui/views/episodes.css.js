// A series: its seasons, each unfolding to its episodes.
export const css = `
.lb .seasons{margin-top:12px;border:1px solid var(--lb-line);border-radius:10px;overflow:hidden}
.lb .season+.season{border-top:1px solid var(--lb-line)}
.lb .srow{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:4px 12px;align-items:center;padding:6px 12px 6px 6px;min-height:46px;list-style:none}
.lb .srow::-webkit-details-marker{display:none}
.lb summary.srow{cursor:pointer}
.lb summary.srow:hover{background:var(--lb-raised)}
.lb .stog{display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px;padding:6px;min-width:0}
.lb .stog .ic{color:var(--lb-muted);transition:transform .12s}
.lb .season[open] .stog .ic{transform:rotate(90deg)}
.lb .stog .sn{font-weight:600}
.lb .stog .sd{color:var(--lb-muted);font-size:13px}
.lb .stog .gap{width:16px;flex:none}
.lb .sact{display:flex;align-items:center}
.lb .eps{margin:0;padding:2px 12px 10px 38px;list-style:none;columns:2;column-gap:28px}
.lb .eps li{display:flex;gap:10px;align-items:baseline;padding:3px 0;break-inside:avoid;font-size:13px}
.lb .eps .no{flex:none;width:30px;color:var(--lb-muted);font-variant-numeric:tabular-nums}
.lb .eps .et{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}
.lb .eps .muted{flex:none;font-size:12.5px}
@media (max-width:640px){
  .lb .eps{columns:1;padding-left:16px}
}
`;
