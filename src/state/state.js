// The page's whole state. Views read it through the selectors, actions
// replace it.

/** @typedef {import("../domain/types.js").MediaItem} MediaItem */
/** @typedef {import("../domain/types.js").Gaps} Gaps */
/** @typedef {import("../domain/types.js").TrashedFile} TrashedFile */

/**
 * A report on show: what the last action of a tab did.
 * @typedef {import("../domain/types.js").Report & {id: number, undone?: boolean}} ShownReport
 */

/**
 * The action waiting for the host: its name in the actions, and the row it
 * is about ("" for an action on the selection or on the whole tab).
 * @typedef {{action: string, key: string}} Busy
 */

/**
 * @typedef {Object} State
 * @property {"loading"|"ready"|"failed"} status of the first read of the libraries
 * @property {string} error why that read failed
 * @property {string} stale why the last re-read failed, "" when it did not:
 *   what was read before stays on the page
 * @property {string} tab id of the tab shown, see tabs/
 * @property {MediaItem[]} items every film and series, as last read
 * @property {Gaps|{error: string}|null} gaps null until evey.media.gaps answered
 * @property {{items: TrashedFile[], totalSize: number}|{error: string}|null} trash
 *   null until evey.media.trashed answered
 * @property {Record<string, true>} dismissed findings set aside, by key (domain/dismissal.js)
 * @property {Record<string, number>} pending items whose move to a trash on
 *   another disk still runs, with when it started: hidden from the findings
 *   until Evey drops them
 * @property {Record<string, true>} stalled items whose move never ended:
 *   shown again, with a note
 * @property {Record<string, true>} keep ids of the copies the administrator
 *   chose to keep instead of the best one, for this visit
 * @property {Record<string, true>} settled TMDB ids a request of this visit
 *   was answered for (domain/requests.js)
 * @property {Record<string, true>} selection keys of the rows selected on
 *   the tab shown; emptied when the tab changes and after an action on it
 * @property {Record<string, string>} query the filter typed on each tab, by tab id
 * @property {Record<string, string>} sort the order chosen on each tab, by tab id
 * @property {string} library id of the library the trash is narrowed to, "" for all
 * @property {number} shown how many rows of the list are rendered; more come on scroll
 * @property {"restore"|null} review the bulk action being reviewed before
 *   it runs: only the one the host does not confirm itself
 * @property {Record<string, ShownReport>} reports by the id of the tab the action started on
 * @property {Busy|null} busy
 * @property {boolean} canTrash false once Evey said it does not offer the call here
 * @property {boolean} canListTrash
 * @property {boolean} canPurge
 * @property {boolean} canRequest
 * @property {boolean} canMerge
 */

/** Rows rendered at first, and added each time the end of the list comes near. */
export const PAGE = 30;

/**
 * @param {Partial<State>} [overrides]
 * @returns {State}
 */
export function initialState(overrides) {
  return {
    status: "loading",
    error: "",
    stale: "",
    tab: "",
    items: [],
    gaps: null,
    trash: null,
    dismissed: {},
    pending: {},
    stalled: {},
    keep: {},
    settled: {},
    selection: {},
    query: {},
    sort: {},
    library: "",
    shown: PAGE,
    review: null,
    reports: {},
    busy: null,
    canTrash: true,
    canListTrash: true,
    canPurge: true,
    canRequest: true,
    canMerge: true,
    ...overrides,
  };
}
