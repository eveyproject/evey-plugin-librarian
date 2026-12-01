// What the views show and what the actions act on, worked out from the
// state through the tab descriptors. Pure: same state, same answers. Each
// answer is kept until what it is made of changes, in caches that belong
// to the object built here, one per page.
import { arrange } from "../domain/rows.js";
import { pickedOf, sumOf } from "../domain/selection.js";
import { memo } from "./memo.js";

/** @typedef {import("./state.js").State} State */
/** @typedef {import("../domain/rows.js").Row} Row */
/** @typedef {import("../tabs/index.js").TabDescriptor} TabDescriptor */
/** @typedef {ReturnType<typeof createSelectors>} Selectors */

/**
 * What a tab adds up to.
 * @typedef {Object} Summary
 * @property {number} count its rows, whatever the filter
 * @property {number} total their measure added up: bytes, films, episodes
 *
 * A tab may add facts of its own (see TabDescriptor.facts).
 */

/**
 * What the selection bar says.
 * @typedef {Object} SelectionSummary
 * @property {number} shown the rows the filter shows, rendered or not
 * @property {number} picked those of them that are selected
 * @property {number} total the measure of the selected rows, of all the rows shown when none is
 */

/**
 * @param {TabDescriptor[]} tabs
 */
export function createSelectors(tabs) {
  const byId = new Map(tabs.map((tab) => [tab.id, tab]));
  // One set of caches per tab: a tab nobody looks at works nothing out.
  const kept = new Map(
    tabs.map((tab) => [
      tab.id,
      {
        read: tab.rows(),
        arranged: memo((rows, query, order, library) => arrange(rows, { query, order, library })),
        index: memo((rows) => new Map(rows.map((row) => [row.key, row]))),
        summary: memo((rows) => ({ count: rows.length, total: sumOf(rows, tab.measure), ...(tab.facts ? tab.facts(rows) : {}) })),
        picked: memo(pickedOf),
      },
    ]),
  );

  /** @param {State} state @returns {TabDescriptor[]} the tabs this Evey has something for */
  function offered(state) {
    return tabs.filter((tab) => !tab.offered || tab.offered(state));
  }

  /** @param {State} state @returns {TabDescriptor} the tab shown; the first one for an unknown id */
  function current(state) {
    const tab = byId.get(state.tab);
    return tab && (!tab.offered || tab.offered(state)) ? tab : offered(state)[0];
  }

  /** @returns {boolean} what the tab lists was read, without an error */
  function ready(state, id) {
    const source = byId.get(id).source(state);
    return !!source && !source.error;
  }

  /** @returns {Row[]} every row of a tab, none when it is not read yet */
  function rows(state, id) {
    return ready(state, id) ? kept.get(id).read(state) : [];
  }

  /** @returns {Row[]} the rows the tab's filter shows, in its order */
  function visible(state, id) {
    const tab = byId.get(id);
    const sort = tab.sorts.find((one) => one.id === state.sort[id]) || tab.sorts[0];
    return kept.get(id).arranged(rows(state, id), state.query[id] || "", sort.order, tab.byLibrary ? state.library : "");
  }

  /** @returns {Row[]} the selected rows of the tab shown: only rows the filter shows */
  function picked(state) {
    const { id } = current(state);
    return kept.get(id).picked(visible(state, id), state.selection);
  }

  /** @returns {Row|undefined} one row of a tab, by its key */
  function row(state, id, key) {
    return kept.get(id).index(rows(state, id)).get(key);
  }

  /** @returns {Summary|null} null while the tab is not read */
  function summary(state, id) {
    return ready(state, id) ? kept.get(id).summary(rows(state, id)) : null;
  }

  /** @param {State} state @returns {SelectionSummary} of the tab shown */
  function selection(state) {
    const tab = current(state);
    const shown = visible(state, tab.id);
    const chosen = picked(state);
    return { shown: shown.length, picked: chosen.length, total: sumOf(chosen.length ? chosen : shown, tab.measure) };
  }

  return { offered, current, ready, rows, visible, picked, row, summary, selection };
}
