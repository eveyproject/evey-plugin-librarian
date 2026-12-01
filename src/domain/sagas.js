// Saga holes read from the numbers in the titles, without any catalog.
import { MOVIE } from "./types.js";
import { sagaKey } from "./titles.js";

/** @typedef {import("./types.js").MediaItem} MediaItem */
/** @typedef {import("./types.js").SagaHole} SagaHole */

/**
 * Numbered groups (at least one film numbered 2 or more) whose sequence
 * 1..max misses numbers. Needs two films of the saga: a lone "Blade II" is a
 * choice, not a hole. Most holes first.
 * @param {MediaItem[]} items
 * @returns {SagaHole[]}
 */
export function findSagaHoles(items) {
  // Null-prototype maps: a base is free text, and "constructor" is a title.
  const groups = Object.create(null);
  for (const item of items || []) {
    if (!item || !item.id || !item.title) continue;
    if (String(item.type || "") !== MOVIE) continue;
    const key = sagaKey(item.title);
    if (!key.base) continue;
    if (!groups[key.base]) groups[key.base] = { nums: Object.create(null), sample: item };
    groups[key.base].nums[key.num] = item;
  }
  const holes = [];
  for (const base of Object.keys(groups)) {
    const { nums, sample } = groups[base];
    const have = Object.keys(nums).map(Number).sort((a, b) => a - b);
    if (have.length < 2) continue;
    const max = have[have.length - 1];
    const missing = [];
    for (let n = 1; n <= max; n++) if (!nums[n]) missing.push(n);
    if (missing.length === 0) continue;
    holes.push({ base, have, missing, sample });
  }
  return holes.sort((a, b) => b.missing.length - a.missing.length);
}
