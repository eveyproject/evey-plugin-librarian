// Reading every film and series through the paged media list.
import { MOVIE, SERIES } from "../domain/types.js";

const PAGE_SIZE = 500;
// A server that ignores paging must not spin the page forever.
const MAX_PAGES = 200;

/**
 * Reads every movie, then every series, page by page: one call returns at
 * most 500 items, and without a type those are mixed with seasons and
 * episodes, so a large library would only ever be half read.
 * @param {(opts: object) => Promise<{items?: object[], total?: number|string}>} list evey.media.list
 * @param {string} [libraryId] narrows to one library
 * @returns {Promise<import("../domain/types.js").MediaItem[]>}
 */
export async function readWatchables(list, libraryId) {
  const out = [];
  for (const type of [MOVIE, SERIES]) {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const opts = { type, page, pageSize: PAGE_SIZE };
      if (libraryId) opts.libraryId = libraryId;
      const resp = await list(opts);
      const items = (resp && resp.items) || [];
      for (const item of items) out.push(item);
      const total = Number(resp && resp.total) || 0;
      if (items.length < PAGE_SIZE || page * PAGE_SIZE >= total) break;
    }
  }
  return out;
}
