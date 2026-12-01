// Buttons in their variants, the checkbox, chips, and the blocks that say a
// state in words.
export const css = `
.lb .btn{appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:32px;padding:5px 10px;
  border:1px solid transparent;border-radius:var(--lb-r-ctl);background:transparent;color:var(--lb-text);
  font:600 13px/1.25 inherit;font-family:inherit;cursor:pointer;text-align:center;transition:background .12s,border-color .12s,color .12s}
.lb .btn.md{min-height:40px;padding:8px 14px;font-size:14px;border-radius:calc(var(--lb-r-ctl) + 2px)}
.lb .btn.primary{background:var(--lb-accent);color:var(--lb-on-accent)}
.lb .btn.primary:hover{background:var(--lb-accent-hover)}
.lb .btn.strong{background:var(--lb-raised);border-color:var(--lb-line)}
.lb .btn.strong:hover{background:var(--lb-hover)}
.lb .btn.ghost{color:var(--lb-text2)}
.lb .btn.ghost:hover{background:var(--lb-raised);color:var(--lb-text)}
.lb .btn.dghost{color:var(--lb-danger-fg)}
.lb .btn.dghost:hover{background:var(--lb-danger-tint)}
.lb .btn.dline{color:var(--lb-danger-fg);border-color:color-mix(in srgb,var(--lb-danger-fg) 60%,transparent)}
.lb .btn.dline:hover{background:var(--lb-danger-tint)}
.lb .btn:disabled{opacity:.45;cursor:not-allowed;pointer-events:none}
.lb .btn[aria-busy="true"]{pointer-events:none;cursor:progress}
.lb .btn[aria-busy="true"] .ic{display:none}
.lb .btn[aria-busy="true"]::before{content:"";flex:none;width:14px;height:14px;border-radius:50%;border:2px solid currentColor;border-top-color:transparent;animation:lb-spin .7s linear infinite}
.lb .btn .lbl{min-width:0}
.lb .spin{flex:none;width:14px;height:14px;border-radius:50%;border:2px solid currentColor;border-top-color:transparent;animation:lb-spin .7s linear infinite}
@keyframes lb-spin{to{transform:rotate(360deg)}}
.lb .link{appearance:none;background:none;border:0;padding:0;font:inherit;color:var(--lb-text);text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--lb-control);cursor:pointer}
.lb .link:hover{text-decoration-color:currentColor}
.lb .xlink{appearance:none;background:none;border:0;padding:2px 0;display:inline-flex;align-items:center;gap:3px;font:600 12px/1.3 inherit;font-family:inherit;color:var(--lb-muted);cursor:pointer;letter-spacing:.02em}
.lb .xlink:hover{color:var(--lb-text);text-decoration:underline;text-underline-offset:3px}
.lb .xlink .ic{width:12px;height:12px}
.lb .icb{appearance:none;flex:none;border:0;background:none;color:var(--lb-muted);width:32px;height:32px;border-radius:8px;display:grid;place-items:center;cursor:pointer}
.lb .icb:hover{background:var(--lb-raised);color:var(--lb-text)}
.lb .ckl{display:inline-flex;align-items:center;gap:10px;min-height:36px;cursor:pointer;font-weight:600}
.lb .ckl.solo{justify-content:center;width:28px;margin:-6px 0 -6px -5px;flex:none}
.lb .ck{appearance:none;flex:none;margin:0;width:18px;height:18px;border-radius:5px;border:1.5px solid var(--lb-control);background:transparent;display:inline-grid;place-content:center;cursor:pointer}
.lb .ck:hover{border-color:var(--lb-text)}
.lb .ck:disabled{opacity:.45;cursor:not-allowed}
.lb .ck:checked,.lb .ck:indeterminate{background:var(--lb-accent);border-color:var(--lb-accent)}
.lb .ck:checked::after{content:"";width:10px;height:6px;border:solid var(--lb-on-accent);border-width:0 0 2px 2px;transform:translateY(-1px) rotate(-45deg)}
.lb .ck:indeterminate::after{content:"";width:9px;height:2px;background:var(--lb-on-accent)}
.lb .chip{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:999px;font-size:12px;line-height:1.5;font-weight:600;white-space:nowrap;background:var(--lb-raised);color:var(--lb-text2)}
.lb .chip .ic{width:13px;height:13px}
.lb .chip .spin{width:11px;height:11px}
.lb .chip.warn{background:var(--lb-warn-tint);color:var(--lb-warn-fg)}
.lb .chip.ok{background:var(--lb-ok-tint);color:var(--lb-ok-fg)}
.lb .chip.err{background:var(--lb-danger-tint);color:var(--lb-danger-fg)}
.lb .chip.info{background:var(--lb-info-tint);color:var(--lb-info-fg)}
.lb .state{display:inline-flex;align-items:center;gap:5px;min-height:32px;padding:0 4px;font-size:13px;font-weight:600;color:var(--lb-info-fg);white-space:nowrap}
.lb .panel{background:var(--lb-surface);border:1px solid var(--lb-control);border-radius:var(--lb-r-card);padding:18px;margin:0 0 12px;scroll-margin-top:12px}
.lb .panel h2{font-size:18px;line-height:1.3;font-weight:650}
.lb .panel .lead{color:var(--lb-muted);margin:4px 0 14px;max-width:72ch}
.lb .notice{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;margin:0 0 12px;border-radius:var(--lb-r-card);background:var(--lb-info-tint)}
.lb .notice>.ic{margin-top:2px;color:var(--lb-info-fg)}
.lb .notice b{display:block;font-weight:600}
.lb .notice p{font-size:13px;color:var(--lb-text2);max-width:72ch}
.lb .blank{display:grid;justify-items:center;gap:6px;text-align:center;padding:48px 16px;border-radius:var(--lb-r-card);background:var(--lb-surface)}
.lb .blank .ic{color:var(--lb-muted);margin-bottom:6px}
.lb .blank.good>.ic{color:var(--lb-ok)}
.lb .blank.bad>.ic{color:var(--lb-danger-fg)}
.lb .blank h2{font-size:16px;font-weight:650}
.lb .blank p{color:var(--lb-muted);max-width:52ch}
.lb .blank .btn{margin-top:10px}
.lb .blank .btn .ic{color:inherit;margin:0}
@media (max-width:640px){
  .lb .btn{min-height:40px;padding:8px 12px}
  .lb .panel{padding:14px}
}
`;
