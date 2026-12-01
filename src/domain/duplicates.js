// Duplicate detection: which items are copies of one film or series.
import { MOVIE, SERIES } from "./types.js";
import { fileWords, normTitle } from "./titles.js";

/** @typedef {import("./types.js").MediaItem} MediaItem */
/** @typedef {import("./types.js").DuplicateGroup} DuplicateGroup */

function isSubset(a, b) {
  for (const word of a) if (!b.has(word)) return false;
  return true;
}

/**
 * Two items with the same title and year are copies of one film only if,
 * when their files are known, they are the same edition, their file names
 * agree (one's words within the other's: release groups add words, they
 * never change them) and their lengths are within 8 %. A film the server
 * misidentified fails one of these.
 * @param {MediaItem} a
 * @param {MediaItem} b
 * @returns {boolean}
 */
export function sameWork(a, b) {
  if (a.filePath && b.filePath) {
    const fa = fileWords(a.filePath);
    const fb = fileWords(b.filePath);
    if (fa.edition !== fb.edition) return false;
    if (!isSubset(fa.words, fb.words) && !isSubset(fb.words, fa.words)) return false;
  }
  const da = Number(a.quality && a.quality.durationMs) || 0;
  const db = Number(b.quality && b.quality.durationMs) || 0;
  if (da > 0 && db > 0 && Math.abs(da - db) / Math.max(da, db) > 0.08) return false;
  return true;
}

// A copy joins a cluster when it is the same work as one of its members.
function cluster(items) {
  const clusters = [];
  for (const item of items) {
    const home = clusters.find((members) => members.some((member) => sameWork(item, member)));
    if (home) home.push(item);
    else clusters.push([item]);
  }
  return clusters;
}

/**
 * Copies of one film or series: same type, same title, same year, and the
 * same work by sameWork. A same title in another year is another film, never
 * listed. Largest groups first.
 * @param {MediaItem[]} items
 * @returns {DuplicateGroup[]}
 */
export function findDuplicates(items) {
  const byKey = new Map();
  for (const item of items || []) {
    if (!item || !item.id || !item.title) continue;
    const type = String(item.type || "");
    if (type !== MOVIE && type !== SERIES) continue;
    const key = type + ":" + normTitle(item.title) + ":" + (item.year || 0);
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(item);
  }
  const groups = [];
  for (const sameTitle of byKey.values()) {
    if (sameTitle.length < 2) continue;
    for (const entries of cluster(sameTitle)) {
      if (entries.length < 2) continue;
      groups.push({ title: entries[0].title, entries });
    }
  }
  return groups.sort((a, b) => b.entries.length - a.entries.length);
}
