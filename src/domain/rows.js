// The rows of each tab: one finding, with what its list filters, sorts and
// sums it by, and what an action on it may touch. Pure and immutable: a row
// that changed is a new object.
import { collectionKey, dupKey, holeKey, seriesKey } from "./dismissal.js";
import { episodeTag, splitPath } from "./format.js";
import { countMissingEpisodes } from "./gaps.js";
import { plan, seriesFiles, sizeOf } from "./plan.js";
import { isRequestable } from "./requests.js";
import { fold } from "./titles.js";
import { MOVIE, SERIES } from "./types.js";

/** @typedef {import("./types.js").MediaItem} MediaItem */
/** @typedef {import("./types.js").DuplicateGroup} DuplicateGroup */
/** @typedef {import("./types.js").SagaGap} SagaGap */
/** @typedef {import("./types.js").SagaHole} SagaHole */
/** @typedef {import("./types.js").SeriesGap} SeriesGap */
/** @typedef {import("./types.js").TrashedFile} TrashedFile */

/**
 * What every row has.
 * @typedef {Object} Row
 * @property {string} key names the row in the selection and in the page
 * @property {string} title
 * @property {string} search folded text the filter is looked up in
 * @property {string} asideKey names the finding once set aside (domain/dismissal.js)
 */

/**
 * @typedef {Row & {group: DuplicateGroup, plan: import("./types.js").Plan, chosen: boolean, bytes: number, pathless: boolean, stalled: string[]}} DuplicateRow
 *   chosen: the kept copy is the administrator's choice, not the best one;
 *   bytes: what the spares weigh; pathless: a film came without its path;
 *   stalled: ids of the copies whose move to the trash never ended
 */
/** @typedef {Row & {saga: SagaGap, missing: number, requestable: import("./types.js").MissingFilm[], settled: Record<string, true>}} SagaRow */
/** @typedef {Row & {hole: SagaHole, missing: number}} HoleRow */
/** @typedef {Row & {series: SeriesGap, missing: number}} SeriesRow */
/** @typedef {Row & {file: TrashedFile, name: string, dir: string, bytes: number, at: number}} TrashRow name: of the file; bytes: the file and its companions; at: when it was trashed, in milliseconds */

/**
 * @param {DuplicateGroup} group
 * @param {Record<string, true>} [keep] ids of the copies chosen to be kept
 * @param {Record<string, true>} [stalled] ids of the copies whose move to the trash never ended
 * @returns {DuplicateRow}
 */
export function duplicateRow(group, keep = {}, stalled = {}) {
  const planned = plan(group, keep);
  return {
    // Keyed by its first copy, not by its dismissal key: a group that lost
    // a spare is still that group.
    key: "group:" + group.entries[0].id,
    title: group.title,
    search: fold(group.title),
    asideKey: dupKey(group),
    group,
    plan: planned,
    chosen: [...planned.best].some((id) => keep[id]),
    bytes: sizeOf(planned.spares),
    pathless: group.entries.some((entry) => !entry.filePath && String(entry.type) === MOVIE),
    stalled: group.entries.filter((entry) => stalled[entry.id]).map((entry) => entry.id),
  };
}

/**
 * The copy of a row that may go to the trash under that id: one with a
 * file, and never the kept one.
 * @param {DuplicateRow} row
 * @param {string} id
 * @returns {MediaItem|null}
 */
export function spareOf(row, id) {
  const item = row.group.entries.find((entry) => entry.id === id);
  return item && item.filePath && !row.plan.best.has(id) ? item : null;
}

/**
 * The entries of a series whose episodes a merge brings into the entry of
 * that id: every other entry of the group Evey gave a folder for. None when
 * that id is not such an entry itself.
 * @param {DuplicateRow} row
 * @param {string} into
 * @returns {MediaItem[]}
 */
export function mergeSources(row, into) {
  const mergeable = row.group.entries.filter((entry) => String(entry.type) === SERIES && seriesFiles(entry));
  return mergeable.some((entry) => entry.id === into) ? mergeable.filter((entry) => entry.id !== into) : [];
}

/**
 * The copy kept instead of a spare: the kept one of its year.
 * @param {DuplicateRow} row
 * @param {MediaItem} spare
 * @returns {string} its id, "" when none
 */
export function keptFor(row, spare) {
  const kept = row.group.entries.find((entry) => row.plan.best.has(entry.id) && (entry.year || 0) === (spare.year || 0));
  return kept ? kept.id : "";
}

/**
 * What a "keep the best" of these rows moves: the spares of each, with the
 * copy kept instead of each; the groups with none left out.
 * @param {DuplicateRow[]} rows
 * @returns {import("./report.js").Move[]}
 */
export function movesOf(rows) {
  return rows.map((row) => moveOf(row, row.plan.spares)).filter((move) => move.targets.length > 0);
}

/**
 * @param {DuplicateRow} row
 * @param {MediaItem[]} targets copies of the row that go to the trash
 * @returns {import("./report.js").Move}
 */
export function moveOf(row, targets) {
  const kept = {};
  for (const target of targets) {
    const id = keptFor(row, target);
    if (id) kept[target.id] = id;
  }
  return { group: row.group, targets, kept };
}

/**
 * @param {SagaGap} saga
 * @param {Record<string, true>} [settled] see domain/requests.js
 * @returns {SagaRow} found by the saga's name or by a missing film's title
 */
export function sagaRow(saga, settled = {}) {
  const films = saga.missing || [];
  const key = collectionKey(saga);
  return {
    key,
    title: saga.name,
    search: fold([saga.name, ...films.map((film) => film.title)].join("\n")),
    asideKey: key,
    saga,
    missing: films.length,
    requestable: films.filter((film) => isRequestable(film, settled)),
    settled,
  };
}

/** @param {SagaHole} hole @returns {HoleRow} */
export function holeRow(hole) {
  const key = holeKey(hole);
  return { key, title: hole.sample.title, search: fold(hole.sample.title), asideKey: key, hole, missing: hole.missing.length };
}

/** @param {SeriesGap} series @returns {SeriesRow} */
export function seriesRow(series) {
  const key = seriesKey(series);
  return { key, title: series.title, search: fold(series.title), asideKey: key, series, missing: countMissingEpisodes(series) };
}

// "Dune (2021)", "Dark - S01E02": what Evey recorded of the film or episode,
// empty when it kept no record.
function workOf(file) {
  if (file.itemType === "episode") {
    return [file.seriesTitle || file.title, episodeTag(file.season, file.episode)].filter(Boolean).join(" - ");
  }
  return file.title ? file.title + (Number(file.year) > 0 ? " (" + file.year + ")" : "") : "";
}

/**
 * @param {TrashedFile} file
 * @returns {TrashRow} titled by the film or episode when Evey recorded it,
 *   else by the file's name; found by either and by its whole original path
 */
export function trashRow(file) {
  const path = file.originalPath || file.trashedPath;
  const { dir, file: name } = splitPath(path);
  const work = workOf(file);
  return {
    key: file.trashedPath,
    title: work || name,
    name,
    search: fold(work + "\n" + path),
    asideKey: file.trashedPath,
    file,
    dir,
    bytes: (Number(file.size) || 0) + (Number(file.companionsSize) || 0),
    at: Date.parse(file.trashedAt) || 0,
  };
}

/**
 * The libraries that have something in the trash, by name.
 * @param {TrashRow[]} rows
 * @returns {{id: string, name: string}[]}
 */
export function librariesOf(rows) {
  const names = new Map();
  for (const { file } of rows) names.set(file.libraryId, file.libraryName || file.libraryId);
  return [...names].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}

/** Orders, for the tabs to offer: by title, by a numeric field either way. */
export const byTitle = (a, b) => a.title.localeCompare(b.title);
export const most = (field) => (a, b) => b[field] - a[field] || byTitle(a, b);
export const least = (field) => (a, b) => a[field] - b[field] || byTitle(a, b);

/**
 * The rows a list shows: those the filter finds, in the order asked.
 * @template {Row} R
 * @param {R[]} rows
 * @param {Object} how
 * @param {string} [how.query] free text, matched whatever its case and accents
 * @param {(a: R, b: R) => number} how.order
 * @param {string} [how.library] a library id, for the rows of the trash
 * @returns {R[]} a new array
 */
export function arrange(rows, { query, order, library }) {
  const needle = fold(query).trim();
  return rows
    .filter((row) => (!needle || row.search.includes(needle)) && (!library || row.file.libraryId === library))
    .sort(order);
}
