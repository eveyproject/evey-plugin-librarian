// The pieces every list shares: the card of a finding, its title and the
// lines under it, a file path, the box that selects it.
import { splitPath } from "../../domain/format.js";
import { add, h } from "../dom.js";
import { checkbox, setChecked } from "./controls.js";

/** @typedef {import("../render.js").Ui} Ui */

/**
 * The frame of a finding: its box, an optional poster, the title block and
 * its actions. The caller appends the rest to the card.
 * @param {Object} parts
 * @param {string} parts.label names the card for assistive tech
 * @param {HTMLElement} parts.check
 * @param {HTMLElement} [parts.poster]
 * @param {(Node|null|false)[]} parts.heading the title and the lines under it
 * @param {(Node|null|false)[]} parts.actions
 * @returns {HTMLElement}
 */
export function card({ label, check, poster, heading, actions }) {
  const el = h("section", "card");
  el.setAttribute("aria-label", label);
  const main = add(h("div", "gmain"), add(h("div", "gt"), ...heading), add(h("div", "gact"), ...actions));
  return add(el, add(h("div", "ghead" + (poster ? "" : " nop")), check, poster, main));
}

/** A card title, the year after it in a lighter weight. */
export function title(text, year) {
  return add(h("h3", "ttl", text), year && h("span", "yr", String(year)));
}

/** The line of counts, chips and links under a title. */
export function meta(nodes) {
  return add(h("div", "meta"), ...nodes);
}

/**
 * A path in two parts: the folder gives way first, in its middle, and the
 * file name stays behind its separator, so a cut folder never runs into the
 * name.
 * @param {string} path
 * @param {boolean} [dirOnly] the name is shown elsewhere
 */
export function pathLine(path, dirOnly) {
  const { dir, file } = splitPath(path);
  const el = h("div", "path");
  el.title = path;
  if (dirOnly) return add(el, h("span", "dir", dir));
  return add(el, h("span", "dir", dir.slice(0, -1)), h("span", "file", dir.slice(-1) + file));
}

/**
 * The box that selects a row, named after it.
 * @param {Ui} ui
 * @param {import("../../domain/rows.js").Row} row only its key and title are read
 */
export function rowCheck(ui, row) {
  const { key } = row;
  return checkbox({ label: ui.t("selectItem", row.title), solo: true, onChange: () => ui.actions.toggleSelected(key) });
}

/**
 * Shows a row as selected or not, in place: a tick redraws nothing, and the
 * box keeps the focus.
 * @param {Element} el the row's element, which holds a rowCheck
 * @param {boolean} picked
 */
export function markPicked(el, picked) {
  el.classList.toggle("picked", picked);
  setChecked(el, picked);
}
