// The tab bar.
export const css = `
.lb .tabs{display:grid;grid-template-columns:repeat(var(--lb-tabs,4),minmax(0,1fr));gap:8px;margin:0 0 20px}
.lb .tab{appearance:none;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:2px 10px;align-items:center;text-align:left;padding:12px 14px;border-radius:var(--lb-r-card);
  border:1px solid transparent;background:var(--lb-surface);color:var(--lb-text2);font:inherit;font-family:inherit;cursor:pointer;transition:background .12s,color .12s}
.lb .tab:hover{background:var(--lb-raised);color:var(--lb-text)}
.lb .tab .ic{grid-row:1/3;align-self:center}
.lb .tab .tl{font-weight:600;font-size:14px;line-height:1.3}
.lb .tab .ts{grid-column:2;min-height:17px;font-size:12.5px;line-height:1.35;color:var(--lb-muted)}
.lb .tab .tn{grid-row:1/3;grid-column:3;font-size:22px;font-weight:700;line-height:1;color:var(--lb-text)}
.lb .tab[aria-selected="true"]{background:var(--lb-raised);color:var(--lb-text);border-color:var(--lb-line);box-shadow:inset 0 -3px 0 var(--lb-accent)}
.lb .tab[aria-selected="true"] .ic{color:var(--lb-accent)}
@media (max-width:900px){
  .lb .tabs{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:640px){
  .lb .tab{padding:10px 12px;gap:2px 8px}
  .lb .tab .ic,.lb .tab .tn{grid-row:1}
  .lb .tab .tn{font-size:18px}
  .lb .tab .ts{grid-column:1/-1}
}
`;
