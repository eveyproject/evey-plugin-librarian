// The page's icons: one set drawn for it on a 24 grid, stroked with the
// text colour, so each follows its button or its chip on any theme.
const SVG = "http://www.w3.org/2000/svg";

const SHAPES = {
  copies: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  saga: '<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 12.5 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
  tv: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="m8 2.5 4 4.5 4-4.5"/>',
  trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="m6 7 1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  restore: '<path d="M12 15V4"/><path d="m8 8 4-4 4 4"/><path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>',
  undo: '<path d="M8 5 3.5 9.5 8 14"/><path d="M3.5 9.5H14a5.5 5.5 0 0 1 0 11h-3"/>',
  retry: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>',
  open: '<path d="M7 17 17 7"/><path d="M9 7h8v8"/>',
  ext: '<path d="M14 5h5v5"/><path d="m19 5-8 8"/><path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  okc: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  chev: '<path d="m9 5 7 7-7 7"/>',
  sort: '<path d="M7 4v16"/><path d="m3 8 4-4 4 4"/><path d="M17 20V4"/><path d="m13 16 4 4 4-4"/>',
  send: '<path d="M21 3 10 14"/><path d="m21 3-6.5 18-4.5-7-7-4.5L21 3Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  alert: '<path d="M12 4 2.5 20h19L12 4Z"/><path d="M12 10v4.5"/><path d="M12 17.4v.1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.6v.1"/>',
  hide: '<path d="m4 4 16 16"/><path d="M10.5 6.1A9.3 9.3 0 0 1 12 6c5 0 8.5 4 9.5 6-.4.9-1.3 2.1-2.5 3.2"/><path d="M6.6 7.7C4.6 9 3.2 10.7 2.5 12c1 2 4.5 6 9.5 6 1.4 0 2.6-.3 3.7-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  merge: '<path d="M6 4v4a6 6 0 0 0 6 6h6"/><path d="M6 20v-4a6 6 0 0 1 2-4.5"/><path d="m15 10.5 3.5 3.5-3.5 3.5"/>',
  neq: '<path d="M5 9h14M5 15h14M16 4 8 20"/>',
  film: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v18M16 3v18M4 8h4M4 13h4M4 18h4M16 8h4M16 13h4M16 18h4"/>',
  file: '<path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5"/>',
  star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8L12 3.5Z"/>',
  lib: '<path d="M5 4v16M9.5 4v16"/><path d="m14 5 4.5 14.5"/><path d="M3 20h18"/>',
};

/**
 * @param {keyof typeof SHAPES} name
 * @param {""|"l"|"xl"} [size] 16px, or 20 (tabs), or 32 (empty states)
 * @returns {SVGElement} decorative: the words beside it carry the meaning
 */
export function icon(name, size) {
  const el = document.createElementNS(SVG, "svg");
  el.setAttribute("class", "ic" + (size ? " " + size : ""));
  el.setAttribute("viewBox", "0 0 24 24");
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = SHAPES[name];
  return el;
}

/** The turning ring of something in progress. */
export function spinner() {
  const el = document.createElement("span");
  el.className = "spin";
  return el;
}
