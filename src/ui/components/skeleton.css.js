// The shapes that stand for a list while it is read.
export const css = `
.lb .sk{border-radius:6px;background:linear-gradient(90deg,var(--lb-raised) 25%,var(--lb-hover) 45%,var(--lb-raised) 65%);background-size:300% 100%;animation:lb-shim 1.6s linear infinite}
@keyframes lb-shim{from{background-position:100% 0}to{background-position:-50% 0}}
.lb .skrow{display:flex;gap:12px;align-items:center}
.lb .skcol{flex:1;display:grid;gap:8px}
.lb .skrows{display:grid;gap:8px;margin-top:14px}
`;
