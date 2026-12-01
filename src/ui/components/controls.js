// The controls every view is made of: buttons in their variants, the
// checkbox, and the notices that say a state in words.
import { add, h } from "../dom.js";
import { icon } from "./icons.js";

/**
 * A button: always an icon and a verb, since colour alone cannot tell the
 * main action from a destructive one on every theme.
 * @param {Object} spec
 * @param {string} spec.label
 * @param {string} [spec.icon] a name in icons.js
 * @param {"primary"|"strong"|"ghost"|"dghost"|"dline"} [spec.variant] primary: the one main
 *   action of a bar or a panel; strong: the main action of a card or a row;
 *   ghost: the rest; dghost, dline: destructive, in a row and in a bar
 * @param {boolean} [spec.md] the size of bars and panels
 * @param {string} [spec.aria] a longer name than the label, or one that
 *   tells this button from its likes in the other rows
 * @param {[string, string]} [spec.host] the action that waits for the host
 *   and the key it is about, as in state.busy: see markBusy
 * @param {(ev: Event) => void} spec.onClick
 * @returns {HTMLButtonElement}
 */
export function button({ label, icon: name, variant = "strong", md, aria, host, onClick }) {
  const el = h("button", "btn " + variant + (md ? " md" : ""));
  el.type = "button";
  if (aria) el.setAttribute("aria-label", aria);
  if (host) [el.dataset.action, el.dataset.key] = host;
  add(el, name && icon(name), h("span", "lbl", label));
  el.onclick = onClick;
  return el;
}

/**
 * While an action waits for the host, its button says so and every other
 * button that would ask the host something is disabled: a second window
 * cannot open, and a button never looks live while it is not.
 * @param {Element} root
 * @param {import("../../state/state.js").Busy|null} busy
 */
export function markBusy(root, busy) {
  for (const el of root.querySelectorAll("button[data-action]")) {
    const mine = !!busy && el.dataset.action === busy.action && el.dataset.key === busy.key;
    el.disabled = !!busy && !mine;
    // The one that waits keeps the focus, so it is not disabled, only said to be.
    for (const name of ["aria-busy", "aria-disabled"]) {
      if (mine) el.setAttribute(name, "true");
      else el.removeAttribute(name);
    }
  }
}

/** A button that is only its icon, named for assistive tech and on hover. */
export function iconButton(name, label, onClick) {
  const el = add(h("button", "icb"), icon(name));
  el.type = "button";
  el.title = label;
  el.setAttribute("aria-label", label);
  el.onclick = onClick;
  return el;
}

/** A button that reads as a link in a sentence. */
export function linkButton(label, onClick) {
  const el = h("button", "link", label);
  el.type = "button";
  el.onclick = onClick;
  return el;
}

/**
 * @param {Object} spec
 * @param {string} spec.label
 * @param {boolean} [spec.solo] the box alone, the label kept for assistive tech
 * @param {boolean} [spec.disabled]
 * @param {() => void} spec.onChange
 * @returns {HTMLLabelElement} see setChecked
 */
export function checkbox({ label, solo, disabled, onChange }) {
  const box = h("input", "ck");
  box.type = "checkbox";
  box.disabled = !!disabled;
  box.onchange = onChange;
  if (solo) box.setAttribute("aria-label", label);
  return add(h("label", "ckl" + (solo ? " solo" : "")), box, !solo && h("span", "cnt", label));
}

/**
 * @param {Element} holder a checkbox, or anything that holds one
 * @param {boolean} checked
 * @param {boolean} [partly] some, not all: the box shows a dash
 */
export function setChecked(holder, checked, partly) {
  const box = holder.querySelector(".ck");
  box.checked = checked;
  box.indeterminate = !checked && !!partly;
}

/** A pill: neutral, or warn, ok, err, info. */
export function chip(text, kind, lead) {
  return add(h("span", "chip" + (kind ? " " + kind : "")), lead, text);
}

/** A state said in place of a button: "Requested". */
export function stateTag(name, text, title) {
  const el = add(h("span", "state"), icon(name), text);
  if (title) el.title = title;
  return el;
}

/**
 * A block that stands for a list: nothing to show, nothing found, or a
 * failure.
 * @param {Object} spec
 * @param {""|"good"|"bad"} [spec.kind] good: nothing to fix; bad: a failure, announced
 * @param {string} spec.icon
 * @param {string} spec.title
 * @param {string} spec.hint
 * @param {(Node|null|false)[]} [spec.more] a reason, a button
 */
export function blank({ kind, icon: name, title, hint, more = [] }) {
  const el = h("div", "blank" + (kind ? " " + kind : ""));
  if (kind === "bad") el.setAttribute("role", "alert");
  return add(el, icon(name, "xl"), h("h2", "", title), h("p", "", hint), ...more);
}

/** A boxed note, with a title and a sentence. */
export function notice(title, body) {
  const el = h("div", "notice");
  el.setAttribute("role", "note");
  return add(el, icon("info"), add(h("div"), h("b", "", title), h("p", "", body)));
}
