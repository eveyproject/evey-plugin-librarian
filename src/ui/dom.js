// The two builders every view is made of.

/**
 * @param {string} tag
 * @param {string} [className]
 * @param {string|null} [text]
 * @returns {HTMLElement}
 */
export function h(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}

/**
 * Appends the children that exist, so a view writes `cond && node` in line.
 * @template {Element} P
 * @param {P} parent
 * @param {...(Node|string|null|undefined|false)} children
 * @returns {P}
 */
export function add(parent, ...children) {
  for (const child of children) if (child) parent.append(child);
  return parent;
}
