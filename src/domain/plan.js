// The plan for a duplicate group: the copy to keep, the spares, their size.
import { bestOf, better } from "./quality.js";

/** @typedef {import("./types.js").MediaItem} MediaItem */
/** @typedef {import("./types.js").DuplicateGroup} DuplicateGroup */
/** @typedef {import("./types.js").Plan} Plan */

// Copies by year, oldest year first.
function byYear(entries) {
  const years = new Map();
  for (const entry of entries) {
    const year = entry.year || 0;
    if (!years.has(year)) years.set(year, []);
    years.get(year).push(entry);
  }
  return [...years.entries()].sort((a, b) => a[0] - b[0]).map(([, copies]) => copies);
}

/**
 * For each year with several copies that have a file, the one to keep and
 * the spares: the best copy, unless the administrator chose another one of
 * them. Series are folders, never planned.
 * @param {DuplicateGroup} group
 * @param {Record<string, true>} [keep] ids of the copies chosen to be kept
 * @returns {Plan}
 */
export function plan(group, keep = {}) {
  const best = new Set();
  const spares = [];
  for (const copies of byYear(group.entries)) {
    const files = copies.filter((entry) => !!entry.filePath);
    if (files.length < 2) continue;
    const top = files.find((file) => keep[file.id]) || bestOf(files);
    best.add(top.id);
    for (const file of files) if (file !== top) spares.push(file);
  }
  return { best, spares };
}

/**
 * The copies in display order: newest year first, then best quality first.
 * @param {MediaItem[]} entries
 * @returns {MediaItem[]}
 */
export function sortCopies(entries) {
  return entries.slice().sort((a, b) => {
    const ya = a.year || 0;
    const yb = b.year || 0;
    if (ya !== yb) return yb - ya;
    // Two entries of one series: the fuller one first.
    const ea = seriesFiles(a);
    const eb = seriesFiles(b);
    if (ea && eb && ea.episodes !== eb.episodes) return eb.episodes - ea.episodes;
    if (better(a, b)) return -1;
    return better(b, a) ? 1 : 0;
  });
}

// "S02", "Season 2", "Saison 02", "Staffel 1", "Temporada 3", "Specials".
const SEASON_FOLDER = /^(s|season|saison|staffel|temporada|stagione)[ ._-]?\d+$|^specials$/i;

// A series with one season on disk comes with that season's folder: the
// series' own folder is the one above it.
function showFolder(folder) {
  const cut = folder.lastIndexOf("/");
  return cut > 0 && SEASON_FOLDER.test(folder.slice(cut + 1)) ? folder.slice(0, cut) : folder;
}

/**
 * What Evey says of a series' files: null for a film, or when the server
 * says nothing (an older one, or no media.files permission).
 * @param {MediaItem} item
 * @returns {import("./types.js").SeriesFiles|null}
 */
export function seriesFiles(item) {
  const files = item && item.series;
  if (!files || !files.folder) return null;
  return {
    folder: showFolder(String(files.folder)),
    seasons: Number(files.seasons) || 0,
    episodes: Number(files.episodes) || 0,
    size: Number(files.size) || 0,
  };
}

/**
 * @param {MediaItem[]} items
 * @returns {number} bytes
 */
export function sizeOf(items) {
  let total = 0;
  for (const item of items) total += Number(item.fileSize) || 0;
  return total;
}
