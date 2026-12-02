// The filter field and the native selects.
export const css = `
.lb .tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 8px}
.lb .field{position:relative;flex:1 1 220px;max-width:340px;display:flex;align-items:center}
.lb .field .ic{position:absolute;left:10px;color:var(--lb-muted);pointer-events:none}
.lb .field input{appearance:none;width:100%;height:36px;padding:0 32px;border-radius:var(--lb-r-ctl);border:1px solid var(--lb-control);background:var(--lb-surface);color:var(--lb-text);font:inherit;font-family:inherit}
.lb .field input::placeholder{color:var(--lb-muted);opacity:1}
.lb .field input::-webkit-search-cancel-button{display:none}
.lb .field .clr{position:absolute;right:4px;width:28px;height:28px;border-radius:6px}
.lb .sel{position:relative;display:inline-flex;align-items:center;flex:0 1 auto;min-width:0}
.lb .sel .ic{position:absolute;left:10px;color:var(--lb-muted);pointer-events:none}
.lb .sel select{appearance:none;height:36px;max-width:100%;padding:0 30px 0 32px;border-radius:var(--lb-r-ctl);border:1px solid var(--lb-control);background:var(--lb-surface);color:var(--lb-text);font:inherit;font-family:inherit;cursor:pointer;text-overflow:ellipsis}
.lb .sel::after{content:"";position:absolute;right:12px;width:7px;height:7px;border:solid var(--lb-muted);border-width:0 1.75px 1.75px 0;transform:translateY(-2px) rotate(45deg);pointer-events:none}
@media (max-width:640px){
  /* Each control takes the row: a select cut to "All libr..." says nothing. */
  .lb .field,.lb .sel{max-width:none;flex:1 1 100%}
  .lb .sel select{width:100%}
}
`;
