// From what the host answered to the one shape the report component shows.
import { episodeTag, splitPath } from "./format.js";

/** @typedef {import("./types.js").MediaItem} MediaItem */
/** @typedef {import("./types.js").DuplicateGroup} DuplicateGroup */
/** @typedef {import("./types.js").Report} Report */

/**
 * Copies to move out of one duplicate group.
 * @typedef {Object} Move
 * @property {DuplicateGroup} group
 * @property {MediaItem[]} targets
 * @property {Record<string, string>} [kept] by the id of a target, the id of the copy kept instead
 */

/** @returns {Report} */
function report(kind, fields) {
  return { kind, done: [], failed: [], pending: [], skipped: [], freedBytes: 0, ...fields };
}

const nameOf = (path) => splitPath(path).file;

/** "Dune (2021)". */
function label(group) {
  const { year } = group.entries[0];
  return group.title + (year ? " (" + year + ")" : "");
}

/**
 * A move to the trash: one line per group for what moved, one per copy
 * still being copied to another disk, one per copy that stayed.
 * @param {Move[]} moves
 * @param {import("../bridge/bridge.js").TrashResult} result
 * @returns {Report}
 */
export function trashReport(moves, result) {
  const origin = new Map();
  for (const { group, targets } of moves) for (const target of targets) origin.set(target.id, { group, target });
  const titleOf = (id) => (origin.has(id) ? label(origin.get(id).group) : String(id || ""));
  // A line about one copy names its file: the group's title alone would not
  // tell it from the copies that moved.
  const copyOf = (id) => (origin.has(id) ? titleOf(id) + " - " + nameOf(origin.get(id).target.filePath) : titleOf(id));
  const sizeOf = (id) => (origin.has(id) ? Number(origin.get(id).target.fileSize) || 0 : 0);

  const trashed = (result && result.trashed) || [];
  const moved = new Map();
  const pending = [];
  for (const one of trashed) {
    if (one.pending) {
      pending.push({ id: one.id, title: copyOf(one.id), count: 1, bytes: sizeOf(one.id) });
      continue;
    }
    const line = moved.get(titleOf(one.id)) || { title: titleOf(one.id), count: 0, bytes: 0 };
    line.count++;
    line.bytes += sizeOf(one.id);
    moved.set(line.title, line);
  }
  const done = [...moved.values()];
  const paths = trashed.map((one) => one.trashedPath).filter(Boolean);
  return report("trash", {
    done,
    pending,
    failed: ((result && result.failed) || []).map((one) => ({ title: copyOf(one.id), reason: one.message })),
    freedBytes: done.reduce((bytes, line) => bytes + line.bytes, 0),
    undo: paths.length ? { type: "restore", paths } : undefined,
  });
}

/**
 * Files deleted from the disk for good. No undo.
 * @param {import("../bridge/bridge.js").PurgeResult} result
 * @returns {Report}
 */
export function purgeReport(result) {
  return report("purge", {
    done: ((result && result.purged) || []).map((path) => ({ title: nameOf(path) })),
    failed: ((result && result.failed) || []).map((one) => ({ title: nameOf(one.trashedPath), reason: one.message })),
    freedBytes: Number(result && result.freedBytes) || 0,
  });
}

/**
 * Files put back in their library, and those that could not come back. Also
 * what an undo that only partly worked turns its report into.
 * @param {import("../bridge/bridge.js").RestoreResult} result
 * @returns {Report}
 */
export function restoreReport(result) {
  return report("restore", {
    done: ((result && result.restored) || []).map((one) => ({ title: nameOf(one.restoredPath || one.trashedPath) })),
    failed: ((result && result.failed) || []).map((one) => ({ title: nameOf(one.trashedPath), reason: one.message })),
  });
}

/**
 * Films asked for: requested, left out by Evey, or refused.
 * @param {import("./types.js").MissingFilm[]} films what was asked, for the titles
 * @param {import("../bridge/bridge.js").RequestResult} result
 * @returns {Report}
 */
export function requestReport(films, result) {
  const titles = new Map(films.map((film) => [Number(film.tmdbId), film.title]));
  const titleOf = (one) => titles.get(Number(one.tmdbId)) || "TMDB " + one.tmdbId;
  return report("request", {
    done: ((result && result.requested) || []).map((one) => ({ title: titleOf(one) })),
    skipped: ((result && result.skipped) || []).map((one) => ({ title: titleOf(one), skip: one.reason })),
    failed: ((result && result.failed) || []).map((one) => ({ title: titleOf(one), reason: one.message })),
    automations: Number(result && result.automations) || 0,
  });
}

const episodeLabel = (one) => [episodeTag(one.season, one.episode), nameOf(one.fromPath || "")].filter(Boolean).join(" - ");

/**
 * Entries of one series brought together: the episodes that moved, those
 * that stayed where they were and why, those that failed. No undo: Evey has
 * no way back for it.
 * @param {import("../bridge/bridge.js").MergeResult[]} results one per entry emptied
 * @returns {Report}
 */
export function mergeReport(results) {
  const all = (key) => results.flatMap((result) => (result && result[key]) || []);
  return report("merge", {
    done: all("moved").map((one) => ({ title: episodeLabel(one) })),
    skipped: all("skipped").map((one) => ({ title: episodeLabel(one), skip: one.state, episodeId: one.episodeId, path: one.fromPath })),
    failed: all("failed").map((one) => ({ title: episodeLabel(one), reason: one.message })),
    emptied: results.some((result) => result && result.sourceRemoved),
    rescan: results.some((result) => result && result.rescan),
  });
}

/**
 * The episode a merge left behind because the kept folder already has it:
 * the copy that may go to the trash. Null for any other line.
 * @param {Report} report
 * @param {string} episodeId
 * @returns {Move|null}
 */
export function duplicateEpisode(report, episodeId) {
  const line = report && report.kind === "merge" && report.skipped.find((one) => one.episodeId === episodeId && one.skip === "conflict_episode");
  if (!line || !line.path) return null;
  return { group: { title: line.title, entries: [{}] }, targets: [{ id: episodeId, filePath: line.path }] };
}

/**
 * Findings set aside; undone by listing them again.
 * @param {"notDup"|"ignore"} kind
 * @param {{key: string, title: string}[]} findings key: see domain/dismissal.js
 * @returns {Report}
 */
export function setAsideReport(kind, findings) {
  return report(kind, {
    done: findings.map((finding) => ({ title: finding.title })),
    undo: { type: "setAside", keys: findings.map((finding) => finding.key) },
  });
}

/**
 * @param {Report} report
 * @returns {boolean} nothing happened: no line of any kind
 */
export function isEmptyReport(report) {
  return report.done.length + report.failed.length + report.pending.length + report.skipped.length === 0;
}
