// Addresses of the public catalog pages. Building them is pure; opening
// them is the bridge's job.
const TMDB = "https://www.themoviedb.org/";

/**
 * A TMDB search by title and year, for an item without a TMDB id.
 * @param {"movie"|"tv"} kind
 * @param {string} title
 * @param {number|string} [year]
 * @returns {string}
 */
export function tmdbSearchUrl(kind, title, year) {
  return TMDB + "search/" + kind + "?query=" + encodeURIComponent(title + (year ? " y:" + year : ""));
}

/**
 * The TMDB page of a film or series: by id, else a search, still one click
 * from it.
 * @param {"movie"|"tv"} kind
 * @param {{tmdbId?: number|string, title?: string, year?: number|string}} item
 * @returns {string}
 */
export function tmdbUrl(kind, item) {
  const id = Number(item.tmdbId) || 0;
  return id ? TMDB + kind + "/" + id : tmdbSearchUrl(kind, item.title || "", item.year);
}

export const tmdbCollectionUrl = (tmdbId) => TMDB + "collection/" + tmdbId;
export const tmdbSeasonUrl = (tmdbId, season) => TMDB + "tv/" + tmdbId + "/season/" + season;
export const tmdbEpisodeUrl = (tmdbId, season, episode) => tmdbSeasonUrl(tmdbId, season) + "/episode/" + episode;

/**
 * The IMDb page, only for a well-formed id.
 * @param {string} [imdbId]
 * @returns {string} empty when there is none
 */
export function imdbUrl(imdbId) {
  return imdbId && /^tt\d+$/.test(String(imdbId)) ? "https://www.imdb.com/title/" + imdbId + "/" : "";
}
