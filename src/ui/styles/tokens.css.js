// The page's colours, radii and shadows. Every colour is a host theme
// variable (the frame shell passes them all) with the dark theme as
// fallback, so the page follows light, dark and any other theme without
// knowing them.
export const css = `
.lb{
  --lb-surface:var(--surface,#151d2e);
  --lb-raised:var(--surface-raised,#1e293b);
  --lb-hover:var(--surface-hover,#2a384f);
  --lb-text:var(--text,#f1f5f9);
  --lb-text2:var(--text-secondary,#94a3b8);
  --lb-muted:var(--text-muted,#90a4bd);
  --lb-accent:var(--accent,#f36464);
  --lb-accent-hover:var(--accent-hover,#f87171);
  --lb-on-accent:var(--filter-active-text,#0a0a0a);
  --lb-danger-fg:var(--badge-error-text,#fca5a5);
  --lb-danger-tint:var(--badge-error-bg,rgba(127,29,29,.5));
  --lb-ok:var(--success,#22c55e);
  --lb-ok-fg:var(--badge-success-text,#6ee7b7);
  --lb-ok-tint:var(--badge-success-bg,rgba(6,78,59,.5));
  --lb-warn:var(--warning,#f97316);
  --lb-warn-fg:var(--badge-warning-text,#fde047);
  --lb-warn-tint:var(--badge-warning-bg,rgba(113,63,18,.5));
  --lb-info-fg:var(--badge-info-text,#93c5fd);
  --lb-info-tint:var(--badge-info-bg,rgba(30,58,95,.5));
  /* The host --border equals --surface-raised on the dark theme: too faint
     for a rule on a card or the outline of a control. These two derive from
     the text colour instead. */
  --lb-line:color-mix(in srgb,var(--lb-text) 11%,transparent);
  --lb-control:color-mix(in srgb,var(--lb-text) 52%,transparent);
  --lb-r-card:var(--radius-md,12px);
  --lb-r-ctl:calc(var(--radius-md,12px) - 4px);
  --lb-r-chip:var(--radius-sm,6px);
  --lb-shadow:var(--shadow-md,0 4px 12px rgba(0,0,0,.35));
  --lb-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
}
`;
