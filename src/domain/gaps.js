// Counting what evey.media.gaps reports.

/** @typedef {import("./types.js").SeriesGap} SeriesGap */
/** @typedef {import("./types.js").SeasonGap} SeasonGap */

/**
 * @param {SeriesGap} series
 * @returns {number} the missing episodes that are listed one by one
 */
export function countMissingEpisodes(series) {
  let n = 0;
  for (const season of series.seasons || []) n += (season.episodes || []).length;
  return n;
}

/**
 * @param {SeriesGap} series
 * @returns {number} the seasons missing whole, without an episode list
 */
export function countWholeSeasons(series) {
  return (series.seasons || []).filter((season) => season.whole && !(season.episodes || []).length).length;
}

/**
 * A season with nothing to unfold: no episode listed, or a whole season
 * whose episodes carry no title.
 * @param {SeasonGap} season
 * @returns {boolean}
 */
export function isFlatSeason(season) {
  const episodes = season.episodes || [];
  return episodes.length === 0 || (!!season.whole && !episodes.some((episode) => episode.title));
}
