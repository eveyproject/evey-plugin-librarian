// Which missing films can be asked for through evey.media.request. Films
// only: Evey has no request for a series or a season.

/** @typedef {import("./types.js").MissingFilm} MissingFilm */

/**
 * @param {MissingFilm} film
 * @returns {boolean} an open request already asks for it
 */
export function isRequested(film) {
  return film.requestStatus === "pending" || film.requestStatus === "approved";
}

/**
 * @param {MissingFilm} film
 * @param {Record<string, true>} [settled] TMDB ids a request call of this
 *   visit already answered for: requested, or left out by Evey for good
 * @returns {boolean} Evey can be asked for it: a TMDB id, no request yet, no answer yet
 */
export function isRequestable(film, settled = {}) {
  const id = Number(film.tmdbId);
  return id > 0 && !isRequested(film) && !settled[id];
}

/**
 * The argument of evey.media.request, each film once.
 * @param {MissingFilm[]} films
 * @returns {{type: "movie", tmdbId: number}[]}
 */
export function requestItems(films) {
  const ids = new Set(films.map((film) => Number(film.tmdbId)).filter((id) => id > 0));
  return [...ids].map((tmdbId) => ({ type: "movie", tmdbId }));
}

/**
 * The films a request call answered for, whatever the answer but a failure:
 * asking again would change nothing.
 * @param {import("../bridge/bridge.js").RequestResult} result
 * @returns {Record<string, true>} by TMDB id
 */
export function settledBy(result) {
  const answered = [...((result && result.requested) || []), ...((result && result.skipped) || [])];
  return Object.fromEntries(answered.map((one) => [Number(one.tmdbId), true]));
}
