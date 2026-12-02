// Keyed, per-region updates without a virtual DOM. A view describes its
// regions; a region whose key and inputs did not change keeps its DOM node,
// so an opened season, a loaded poster and the keyboard focus survive a
// render that changed something else.
//
// A region is drawn from its inputs and from nothing else: `draw` receives
// them as arguments, and is kept as long as each of them is the very same
// value. What it shows can therefore never be older than what it was given,
// and its handlers only ever pass keys on: the actions look up, in the
// state of the moment, what a key means.

/**
 * @typedef {Object} Part
 * @property {string} key names the region among its siblings
 * @property {any[]} inputs what the region is drawn from: primitives, and
 *   objects that are replaced, never changed, when what they hold changes
 * @property {(...inputs: any[]) => HTMLElement} draw
 * @property {(el: HTMLElement) => void} [patch] runs on every render, on a
 *   kept node as on a new one: for what changes too often to redraw (a
 *   tick), or for a region that reconciles its own children
 */

const meta = new WeakMap();

/**
 * @param {string} key
 * @param {any[]} inputs
 * @param {(...inputs: any[]) => HTMLElement} draw
 * @param {(el: HTMLElement) => void} [patch]
 * @returns {Part}
 */
export function region(key, inputs, draw, patch) {
  return { key, inputs, draw, patch };
}

const same = (a, b) => a.length === b.length && a.every((value, i) => value === b[i]);

/** @returns {string|undefined} the key of a node placed by reconcile */
export function keyOf(node) {
  const m = meta.get(node);
  return m && m.key;
}

/** @returns {Element|undefined} the child placed under that key */
export function childByKey(parent, key) {
  return [...parent.children].find((child) => keyOf(child) === key);
}

/**
 * Nodes set aside when their region left a list, to be taken back if it
 * returns with the same inputs: a filter typed and cleared, an order changed
 * and changed back. Bounded: the oldest go first.
 * @param {number} size
 */
export function createPool(size) {
  const nodes = new Map();
  return {
    take(key, inputs) {
      const node = nodes.get(key);
      nodes.delete(key);
      return node && same(meta.get(node).inputs, inputs) ? node : null;
    },
    give(node) {
      const { key } = meta.get(node);
      nodes.delete(key);
      nodes.set(key, node);
      if (nodes.size > size) nodes.delete(nodes.keys().next().value);
    },
  };
}

/**
 * Makes the children of `parent` match `parts`, in order. Nodes that are
 * not kept are removed first, so the kept ones are rarely moved: moving a
 * node drops the focus inside it.
 * @param {Element} parent
 * @param {Part[]} parts
 * @param {ReturnType<typeof createPool>} [pool] where the nodes that leave go, and may come back from
 */
export function reconcile(parent, parts, pool) {
  const existing = new Map();
  for (const child of [...parent.childNodes]) {
    const m = meta.get(child);
    if (m && !existing.has(m.key)) existing.set(m.key, child);
  }

  const next = parts.map((p) => {
    const kept = existing.get(p.key);
    if (kept && same(meta.get(kept).inputs, p.inputs)) {
      existing.delete(p.key);
      return kept;
    }
    const el = (pool && pool.take(p.key, p.inputs)) || p.draw(...p.inputs);
    meta.set(el, { key: p.key, inputs: p.inputs });
    return el;
  });

  const keep = new Set(next);
  for (const child of [...parent.childNodes]) {
    if (keep.has(child)) continue;
    parent.removeChild(child);
    if (pool && meta.has(child)) pool.give(child);
  }
  next.forEach((el, i) => {
    if (parent.childNodes[i] !== el) parent.insertBefore(el, parent.childNodes[i] || null);
  });
  parts.forEach((p, i) => {
    if (p.patch) p.patch(next[i]);
  });
}
