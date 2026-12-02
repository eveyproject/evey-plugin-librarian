// Everything the page does: reading the libraries and the trash, moving,
// restoring and deleting files, requesting films, setting findings aside.
// Actions talk to the host through the bridge and replace the state; views
// only call them, with the key of what was clicked and nothing else: what
// an action sends is always worked out from the state of the moment.
import { plan } from "../domain/plan.js";
import { duplicateEpisode, isEmptyReport, mergeReport, purgeReport, requestReport, restoreReport, setAsideReport, trashReport } from "../domain/report.js";
import { requestItems, settledBy } from "../domain/requests.js";
import { mergeSources, moveOf, movesOf, spareOf } from "../domain/rows.js";
import { toggleAll } from "../domain/selection.js";
import { PAGE } from "./state.js";

/** @typedef {import("../domain/types.js").Report} Report */
/** @typedef {import("../domain/report.js").Move} Move */
/** @typedef {import("./state.js").State} State */
/** @typedef {ReturnType<typeof createActions>} Actions */

const DISMISSED_PREF = "dismissed";
// While a move to another disk runs, the lists are read again this often.
const PENDING_POLL_MS = 10000;
// A copy to another disk takes minutes. One that Evey still lists after
// this long will not end by being waited for: the item is shown again.
const PENDING_MAX_MS = 30 * 60 * 1000;
// Evey scans the library after a restore, so the titles return a moment
// later: the list is read again at these delays.
const AFTER_RESTORE_MS = [4000, 12000];

const messageOf = (err) => (err && err.message ? err.message : String(err));

function parseDismissed(text) {
  const dismissed = {};
  try {
    for (const key of JSON.parse(text || "[]") || []) dismissed[key] = true;
  } catch (err) {
    // A bad value starts empty.
    return {};
  }
  return dismissed;
}

/**
 * @param {Object} deps
 * @param {{get: () => State, set: (patch: Partial<State> | ((state: State) => Partial<State>)) => void}} deps.store
 * @param {import("../bridge/bridge.js").Bridge} deps.bridge
 * @param {import("./selectors.js").Selectors} deps.select
 * @param {(key: string, ...args: any[]) => string} deps.t
 * @param {{setTimeout: Function, clearTimeout: Function}} deps.timers
 * @param {() => number} deps.clock milliseconds since the epoch
 */
export function createActions({ store, bridge, select, t, timers, clock }) {
  let nextReportId = 1;
  // The stored dismissals were read: until then a save could erase them.
  let dismissedRead = false;

  const tabId = () => select.current(store.get()).id;

  // ---- reading ------------------------------------------------------------

  // Every timer of the page, by name: setting one again replaces it, so two
  // re-reads of the same kind never run side by side.
  const waiting = new Map();
  function cancel(name) {
    timers.clearTimeout(waiting.get(name));
    waiting.delete(name);
  }
  function later(name, ms, work) {
    cancel(name);
    const id = timers.setTimeout(() => {
      waiting.delete(name);
      return work();
    }, ms);
    waiting.set(name, id);
  }

  // Reads of one kind may overlap (a poll, a re-read after an action): only
  // the answer to the latest one asked is kept.
  const asked = {};
  function latest(kind) {
    const mine = (asked[kind] = (asked[kind] || 0) + 1);
    return () => asked[kind] === mine;
  }

  // Keeps as pending the items Evey still lists and that have not waited
  // too long; the others are done (gone from the list) or stalled (shown
  // again, with a note). Reads the lists again soon while any remain.
  function settle(items) {
    const state = store.get();
    const listed = new Set(items.map((item) => item.id));
    const pending = {};
    const stalled = {};
    for (const id of Object.keys(state.stalled)) if (listed.has(id)) stalled[id] = true;
    for (const [id, since] of Object.entries(state.pending)) {
      if (!listed.has(id)) continue;
      if (clock() - since < PENDING_MAX_MS) pending[id] = since;
      else stalled[id] = true;
    }
    if (Object.keys(pending).length) later("poll", PENDING_POLL_MS, refresh);
    else cancel("poll");
    return { pending, stalled };
  }

  /** Reads every film and series again. */
  async function load() {
    const current = latest("items");
    try {
      const items = await bridge.listWatchables();
      if (current()) store.set({ status: "ready", error: "", stale: "", items, ...settle(items) });
    } catch (err) {
      if (!current()) return;
      // A failure is said, never hidden: an empty page would read as
      // "nothing to report". But what was already read stays on the page.
      if (store.get().status === "ready") store.set({ stale: messageOf(err) });
      else store.set({ status: "failed", error: messageOf(err) });
    }
  }

  /** Reads what the libraries miss, as Evey works it out from TMDB. */
  async function loadGaps() {
    const current = latest("gaps");
    try {
      const gaps = (await bridge.gaps()) || { series: [], sagas: [] };
      if (current()) store.set({ gaps });
    } catch (err) {
      // After a first answer, a failed re-read keeps it.
      const { gaps } = store.get();
      if (current() && (!gaps || gaps.error)) store.set({ gaps: { error: messageOf(err) } });
    }
  }

  /** Reads what the library trash folders hold, where Evey lists them. */
  async function loadTrash() {
    if (!store.get().canListTrash) return;
    const current = latest("trash");
    try {
      const listing = (await bridge.trashed()) || {};
      if (current()) store.set({ trash: { items: listing.items || [], totalSize: Number(listing.totalSize) || 0 } });
    } catch (err) {
      if (!current()) return;
      const { trash } = store.get();
      if (err.code === "denied") store.set({ canListTrash: false, canPurge: false });
      else if (!trash || trash.error) store.set({ trash: { error: messageOf(err) } });
    }
  }

  // After files moved: the libraries and the trash both changed.
  function refresh() {
    return Promise.all([load(), loadTrash()]);
  }

  // After files came back: now, and again once Evey has scanned them.
  function refreshAfterRestore() {
    AFTER_RESTORE_MS.forEach((delay, i) => later("scan" + i, delay, load));
    return refresh();
  }

  async function readDismissed() {
    const stored = parseDismissed(await bridge.getPref(DISMISSED_PREF));
    dismissedRead = true;
    return stored;
  }

  /** First read: the findings set aside, then the libraries, the gaps and the trash. */
  async function start() {
    try {
      store.set({ dismissed: await readDismissed() });
    } catch (err) {
      // Without prefs nothing is set aside, and nothing is saved over them.
    }
    await Promise.all([refresh(), loadGaps()]);
  }

  /** Reads everything again after a failed read. */
  function retry() {
    if (store.get().status !== "ready") store.set({ status: "loading", error: "" });
    return start();
  }

  // ---- the list on show -----------------------------------------------------

  /** @param {string} tab */
  function selectTab(tab) {
    store.set({ tab, selection: {}, review: null, shown: PAGE });
  }

  /** The filter of the tab shown. @param {string} text */
  function setQuery(text) {
    const id = tabId();
    store.set((state) => ({ query: { ...state.query, [id]: text }, shown: PAGE }));
  }

  /** The order of the tab shown. @param {string} sort the id of one of its sorts */
  function setSort(sort) {
    const id = tabId();
    store.set((state) => ({ sort: { ...state.sort, [id]: sort }, shown: PAGE }));
  }

  /** Narrows the trash to one library. @param {string} library its id, "" for all */
  function setLibrary(library) {
    store.set({ library, shown: PAGE });
  }

  /** Clears the filter of the tab shown, the library with it. */
  function clearFilter() {
    const id = tabId();
    store.set((state) => ({ query: { ...state.query, [id]: "" }, library: "", shown: PAGE }));
  }

  /** Renders the next rows of a long list. */
  function showMore() {
    store.set((state) => ({ shown: state.shown + PAGE }));
  }

  /** Selects a row, or lets it go. @param {string} key */
  function toggleSelected(key) {
    store.set((state) => {
      const selection = { ...state.selection };
      if (selection[key]) delete selection[key];
      else selection[key] = true;
      // A review with nothing left to review closes.
      return { selection, review: Object.keys(selection).length ? state.review : null };
    });
  }

  /** Selects every row the filter shows, rendered or not; or none when they all are. */
  function toggleAllSelected() {
    const state = store.get();
    store.set({ selection: toggleAll(select.visible(state, tabId()), state.selection), review: null });
  }

  function clearSelection() {
    store.set({ selection: {}, review: null });
  }

  /**
   * Makes one copy the kept one of its group. Choosing the best copy again
   * is going back to no choice.
   * @param {string} key of the group's row
   * @param {string} id of the copy
   */
  function keepCopy(key, id) {
    const row = select.row(store.get(), "dups", key);
    if (!row || !row.group.entries.some((entry) => entry.id === id && entry.filePath)) return;
    const keep = { ...store.get().keep };
    for (const entry of row.group.entries) delete keep[entry.id];
    if (!plan(row.group).best.has(id)) keep[id] = true;
    store.set({ keep });
  }

  // ---- reports ----------------------------------------------------------------

  // Puts a report on the tab its action started on. The selection and the
  // review of that action go with it, unless another tab is shown by now:
  // what was ticked there since is not this action's to clear.
  function show(tab, /** @type {Report} */ report) {
    if (isEmptyReport(report)) return;
    store.set((state) => ({
      reports: { ...state.reports, [tab]: { ...report, id: nextReportId++ } },
      ...(tabId() === tab ? { selection: {}, review: null } : {}),
    }));
  }

  /** @param {string} tab the tab whose report goes */
  function dismissReport(tab) {
    store.set((state) => {
      const reports = { ...state.reports };
      delete reports[tab];
      return { reports };
    });
  }

  // ---- asking the host ------------------------------------------------------

  // What a refusal of each call turns off: Evey does not offer it here.
  const OFFERS = { trash: "canTrash", restore: "canTrash", purge: "canPurge", request: "canRequest", merge: "canMerge" };

  // One host action at a time: `busy` names it for the button that waits
  // and disables the others. A "no" in Evey's own confirmation changes
  // nothing and says nothing; the other refusals are said in the reader's
  // words, and a call Evey does not offer here is not offered again.
  async function withHost(call, busy, work) {
    if (store.get().busy) return;
    store.set({ busy });
    try {
      await work();
    } catch (err) {
      if (err.code === "cooldown") bridge.toast("info", t("hostCooldown"));
      else if (err.code === "busy") bridge.toast("info", t("hostBusy"));
      else if (err.code === "denied") {
        store.set({ [OFFERS[call]]: false });
        bridge.toast("info", t("hostDenied"));
      } else if (err.code !== "cancelled" && err.code !== "refused") bridge.toast("error", messageOf(err));
    } finally {
      store.set({ busy: null });
    }
  }

  // ---- duplicates -------------------------------------------------------------

  // Asks Evey to move copies to the trash, one call for every group. Evey
  // confirms with the administrator first.
  async function trash(/** @type {Move[]} */ moves, busy, reason = "duplicate") {
    const tab = tabId();
    const ids = moves.flatMap((move) => move.targets.map((target) => target.id));
    if (!store.get().canTrash || ids.length === 0) return;
    await withHost("trash", busy, async () => {
      const kept = Object.assign({}, ...moves.map((move) => move.kept || {}));
      const result = await bridge.trash(ids, { reason, kept });
      const trashed = (result && result.trashed) || [];
      const since = clock();
      const waits = trashed.filter((one) => one.pending).map((one) => [one.id, since]);
      const gone = new Set(trashed.filter((one) => !one.pending).map((one) => one.id));
      // The moved copies leave the page now; the read that follows confirms.
      store.set((state) => ({
        pending: { ...state.pending, ...Object.fromEntries(waits) },
        items: state.items.filter((item) => !gone.has(item.id)),
      }));
      show(tab, trashReport(moves, result));
      if (trashed.length) await refresh();
    });
  }

  /** Keeps the kept copy of one group and moves its spares. @param {string} key of the group's row */
  function trashSpares(key) {
    const row = select.row(store.get(), "dups", key);
    return trash(row ? movesOf([row]) : [], { action: "trashSpares", key });
  }

  /**
   * Moves one copy, never the kept one.
   * @param {string} key of the group's row
   * @param {string} id of the copy
   */
  function trashCopy(key, id) {
    const row = select.row(store.get(), "dups", key);
    const target = row && spareOf(row, id);
    return trash(target ? [moveOf(row, [target])] : [], { action: "trashCopy", key: id });
  }

  /** Keeps the kept copy of each selected group and moves their spares. */
  function trashPicked() {
    return trash(movesOf(select.picked(store.get())), { action: "trashPicked", key: "" });
  }

  /**
   * Brings the episodes of the other entries of a series into one of them.
   * Evey confirms each entry it empties with the administrator first; a
   * "no" stops there, and what was already brought together is reported.
   * @param {string} key of the group's row
   * @param {string} into id of the entry that receives
   */
  async function mergeSeries(key, into) {
    const tab = tabId();
    const row = select.row(store.get(), "dups", key);
    const sources = row ? mergeSources(row, into) : [];
    if (!store.get().canMerge || sources.length === 0) return;
    await withHost("merge", { action: "mergeSeries", key: into }, async () => {
      const results = [];
      try {
        for (const source of sources) results.push(await bridge.mergeSeries(source.id, into));
      } catch (err) {
        if (results.length === 0) throw err;
        if (err.code !== "cancelled" && err.code !== "refused") bridge.toast("error", messageOf(err));
      }
      show(tab, mergeReport(results));
      // Evey drops the emptied entry at once, and scans a moment later.
      await refreshAfterRestore();
    });
  }

  /**
   * Moves to the trash the episode a merge left behind as a duplicate: the
   * line of that tab's report says which. Evey confirms first.
   * @param {string} tab the tab whose report holds the line
   * @param {string} episodeId
   */
  function trashEpisode(tab, episodeId) {
    const move = duplicateEpisode(store.get().reports[tab], episodeId);
    return trash(move ? [move] : [], { action: "trashEpisode", key: episodeId }, "duplicate_episode");
  }

  // ---- setting aside ------------------------------------------------------------

  // Changes the findings set aside, here and in the prefs. If the stored
  // ones were never read, they are read first and the change is made on top
  // of them; if they still cannot be read, nothing is saved over them.
  async function changeDismissed(change) {
    store.set((state) => ({ dismissed: change({ ...state.dismissed }) }));
    try {
      if (!dismissedRead) {
        const stored = await readDismissed();
        store.set((state) => ({ dismissed: change({ ...stored, ...state.dismissed }) }));
      }
      await bridge.setPref(DISMISSED_PREF, JSON.stringify(Object.keys(store.get().dismissed)));
    } catch (err) {
      // Losing a "not a duplicate" mark costs one click: not worth an
      // error. The finding is set aside for this visit all the same.
    }
  }

  function setAsideRows(rows) {
    if (rows.length === 0) return;
    const tab = select.current(store.get());
    const findings = rows.map((row) => ({ key: row.asideKey, title: row.title }));
    changeDismissed((dismissed) => {
      for (const finding of findings) dismissed[finding.key] = true;
      return dismissed;
    });
    show(tab.id, setAsideReport(tab.aside.kind, findings));
  }

  /** Sets one finding of the tab shown aside. @param {string} key of its row */
  function setAside(key) {
    const row = select.row(store.get(), tabId(), key);
    setAsideRows(row ? [row] : []);
  }

  /** Sets the selected findings aside. */
  function setAsidePicked() {
    setAsideRows(select.picked(store.get()));
  }

  /** Brings findings back. @param {string[]} keys see domain/dismissal.js */
  function restoreDismissed(keys) {
    return changeDismissed((dismissed) => {
      for (const key of keys) delete dismissed[key];
      return dismissed;
    });
  }

  // ---- trash ----------------------------------------------------------------------

  const trashRows = (key) => [select.row(store.get(), "trash", key)].filter(Boolean);
  const pathsOf = (rows) => rows.map((row) => row.file.trashedPath);

  // Puts trashed files back where they were. Evey does not confirm this.
  async function restore(rows, busy) {
    const tab = tabId();
    if (rows.length === 0) return;
    await withHost("restore", busy, async () => {
      show(tab, restoreReport(await bridge.restore(pathsOf(rows))));
      await refreshAfterRestore();
    });
  }

  /** @param {string} key of the file's row */
  function restoreFile(key) {
    return restore(trashRows(key), { action: "restoreFile", key });
  }

  /** Restores the selected files: what the review confirms. */
  function restorePicked() {
    return restore(select.picked(store.get()), { action: "restorePicked", key: "" });
  }

  /** Opens the review of a bulk restore: nothing moves before it is confirmed. */
  function reviewRestore() {
    store.set({ review: "restore" });
  }

  /** Backs out of a review, the selection kept. */
  function closeReview() {
    store.set({ review: null });
  }

  // Asks Evey to delete trashed files from the disk for good. Evey confirms
  // with the administrator first.
  async function purge(target, busy) {
    const tab = tabId();
    if (!store.get().canPurge || (Array.isArray(target) && target.length === 0)) return;
    await withHost("purge", busy, async () => {
      show(tab, purgeReport(await bridge.purge(target)));
      await loadTrash();
    });
  }

  /** @param {string} key of the file's row */
  function purgeFile(key) {
    return purge(pathsOf(trashRows(key)), { action: "purgeFile", key });
  }

  /** Deletes the selected files for good. */
  function purgePicked() {
    return purge(pathsOf(select.picked(store.get())), { action: "purgePicked", key: "" });
  }

  function emptyTrash() {
    return purge({ all: true }, { action: "emptyTrash", key: "" });
  }

  // ---- requests -------------------------------------------------------------------

  // Asks Evey to request missing films. Evey confirms with the
  // administrator first. One film requested is said in a toast; anything
  // else gets a report.
  async function request(films, busy) {
    const tab = tabId();
    const items = requestItems(films);
    if (!store.get().canRequest || items.length === 0) return;
    await withHost("request", busy, async () => {
      const result = await bridge.request(items);
      const report = requestReport(films, result);
      // What Evey answered for is not offered again, whatever the next
      // read of the gaps says of it.
      store.set((state) => ({ settled: { ...state.settled, ...settledBy(result) } }));
      if (items.length === 1 && report.done.length === 1) bridge.toast("success", t("reportRequest", 1));
      else show(tab, report);
      await loadGaps();
    });
  }

  function requestableOf(key) {
    const row = select.row(store.get(), "sagas", key);
    return (row && row.requestable) || [];
  }

  /**
   * @param {string} key of the saga's row
   * @param {number} tmdbId of the missing film
   */
  function requestFilm(key, tmdbId) {
    const films = requestableOf(key).filter((film) => Number(film.tmdbId) === Number(tmdbId));
    return request(films, { action: "requestFilm", key: String(tmdbId) });
  }

  /** Requests every film a saga lacks. @param {string} key of the saga's row */
  function requestSaga(key) {
    return request(requestableOf(key), { action: "requestSaga", key });
  }

  /** Requests every film the selected sagas lack. */
  function requestPicked() {
    const films = select.picked(store.get()).flatMap((row) => row.requestable || []);
    return request(films, { action: "requestPicked", key: "" });
  }

  // ---- undo -----------------------------------------------------------------------

  // Changes a report on show, unless another one took its place.
  function patchReport(tab, id, patch) {
    store.set((state) => {
      const report = state.reports[tab];
      return report && report.id === id ? { reports: { ...state.reports, [tab]: { ...report, ...patch } } } : {};
    });
  }

  /**
   * Undoes what a tab's report says: files come back, findings are listed
   * again. An undo that only partly worked says what came back and what did
   * not, never that all is as before.
   * @param {string} tab
   */
  async function undo(tab) {
    const report = store.get().reports[tab];
    if (!report || !report.undo || report.undone) return;
    const { undo: how, id } = report;
    if (how.type === "setAside") {
      restoreDismissed(how.keys);
      patchReport(tab, id, { undone: true });
      return;
    }
    await withHost("restore", { action: "undo", key: tab }, async () => {
      const outcome = restoreReport(await bridge.restore(how.paths));
      if (outcome.failed.length === 0 && outcome.done.length > 0) patchReport(tab, id, { undone: true });
      else if (!isEmptyReport(outcome)) patchReport(tab, id, { ...outcome, undo: undefined });
      await refreshAfterRestore();
    });
  }

  /** Goes to an item's page in Evey. @param {string} id */
  function openItem(id) {
    bridge.navigate("/media/" + id);
  }

  /** Opens a TMDB or IMDb page in a new tab. @param {string} url */
  function openExternal(url) {
    bridge.openExternal(url);
  }

  return {
    start, retry, load, loadGaps, loadTrash,
    selectTab, setQuery, setSort, setLibrary, clearFilter, showMore,
    toggleSelected, toggleAllSelected, clearSelection, keepCopy,
    trashSpares, trashCopy, trashPicked, mergeSeries, trashEpisode,
    setAside, setAsidePicked, restoreDismissed,
    restoreFile, restorePicked, reviewRestore, closeReview, purgeFile, purgePicked, emptyTrash,
    requestFilm, requestSaga, requestPicked,
    undo, dismissReport,
    openItem, openExternal,
  };
}
