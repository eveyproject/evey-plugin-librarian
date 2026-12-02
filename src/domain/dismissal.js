// Keys of the findings an administrator set aside, kept in the plugin's
// prefs. One prefix per kind of finding.

/** @typedef {import("./types.js").DuplicateGroup} DuplicateGroup */

/**
 * Names a duplicate group by its copies: a new copy changes the key and
 * brings the group back.
 * @param {DuplicateGroup} group
 * @returns {string}
 */
export function dupKey(group) {
  return "dup:" + group.entries.map((entry) => entry.id).sort().join(",");
}

export const holeKey = (hole) => "hole:" + hole.base;
export const seriesKey = (series) => "series:" + series.seriesId;
export const collectionKey = (saga) => "saga:" + saga.collectionId;

/** The keys the Duplicates tab can bring back. */
export const isDupKey = (key) => key.startsWith("dup:");
/** The keys the Incomplete sagas tab can bring back. */
export const isSagaKey = (key) => key.startsWith("saga:") || key.startsWith("hole:");
/** The keys the Missing episodes tab can bring back. */
export const isSeriesKey = (key) => key.startsWith("series:");
