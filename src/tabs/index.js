// The tabs of the page, in order. Everything a tab is hangs on its
// descriptor: the tab bar, the selectors, the actions' reports and the
// renderer all read this list. A new tab is one descriptor here and its
// view.
import { duplicates } from "./duplicates.js";
import { episodes } from "./episodes.js";
import { sagas } from "./sagas.js";
import { trash } from "./trash.js";

/** @typedef {import("../state/state.js").State} State */
/** @typedef {import("../domain/rows.js").Row} Row */
/** @typedef {(key: string, ...args: any[]) => string} T */

/**
 * An action on the selection, in the selection bar.
 * @typedef {Object} BulkAction
 * @property {(t: T) => string} label
 * @property {string} icon a name in ui/components/icons.js
 * @property {"primary"|"strong"|"dline"} [variant] the main one is primary, and comes last
 * @property {string} run the name of the action it calls, without arguments
 * @property {boolean} [host] the action waits for the host: the button shows it
 * @property {(state: State, picked: Row[]) => boolean} [offered] absent: always
 */

/**
 * @typedef {Object} TabDescriptor
 * @property {string} id the value of state.tab, and the key of its filter, order and report
 * @property {string} icon a name in ui/components/icons.js
 * @property {(t: T) => string} label
 * @property {(state: State) => boolean} [offered] absent: always
 * @property {(state: State) => object|null} source what the tab lists comes
 *   from: null until read, an object with `error` when the read failed
 * @property {() => (state: State) => Row[]} rows builds the reader of every
 *   row of the tab; each reader owns its caches
 * @property {string} measure the numeric field of a row that a tab and a selection add up
 * @property {(rows: Row[]) => object} [facts] what else the tab's view needs
 *   of all its rows, worked out with its summary
 * @property {{id: string, label: (t: T) => string, order: (a: any, b: any) => number}[]} sorts the default one first
 * @property {(t: T) => string} filter what the filter field looks in
 * @property {boolean} [byLibrary] the rows can be narrowed to a library
 * @property {{kind: "notDup"|"ignore", owns: (key: string) => boolean, line: (t: T, n: number) => string}} [aside]
 *   how a finding is set aside: the report's kind, which dismissal keys
 *   are the tab's, and the line that brings them back
 * @property {(ui: import("../ui/render.js").Ui, total: number) => string} adds a measure in words: "12.5 GB to recover"
 * @property {(ui: import("../ui/render.js").Ui, count: number, total: number) => string} holds what the list holds
 * @property {(t: T, n: number) => string} selected "3 selected", agreeing with what the tab lists
 * @property {BulkAction[]} bulk
 * @property {(ctx: import("../ui/render.js").Context) => import("../ui/reconcile.js").Part[]} view the tab's page
 */

/** @type {TabDescriptor[]} */
export const TABS = [duplicates, sagas, episodes, trash];
