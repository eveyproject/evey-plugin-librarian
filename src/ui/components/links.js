// Links to the public catalogs, as quiet buttons: the sandbox cannot follow
// an anchor, the host opens the page.
import { imdbUrl, tmdbUrl } from "../../domain/links.js";
import { add, h } from "../dom.js";
import { icon } from "./icons.js";

/** @typedef {import("../render.js").Ui} Ui */

/**
 * @param {Ui} ui
 * @param {string} label "TMDB", "IMDb"
 * @param {string} about what the page is of, for a name unlike the other rows' links
 * @param {string} url
 * @returns {HTMLButtonElement}
 */
export function externalLink(ui, label, about, url) {
  const el = add(h("button", "xlink", label), icon("ext"));
  el.type = "button";
  el.title = url;
  el.setAttribute("aria-label", ui.named(label, about));
  el.onclick = (ev) => {
    // The link may sit in a <summary>: the click must not fold the season.
    ev.stopPropagation();
    ev.preventDefault();
    ui.actions.openExternal(url);
  };
  return el;
}

/**
 * TMDB (by id, else a search) and IMDb (by id only) for a film or a series.
 * @param {Ui} ui
 * @param {"movie"|"tv"} kind
 * @param {{tmdbId?: number|string, imdbId?: string, title?: string, year?: number|string}} item
 * @returns {HTMLElement[]}
 */
export function catalogLinks(ui, kind, item) {
  const imdb = imdbUrl(item.imdbId);
  return [externalLink(ui, "TMDB", item.title, tmdbUrl(kind, item)), imdb && externalLink(ui, "IMDb", item.title, imdb)].filter(Boolean);
}
