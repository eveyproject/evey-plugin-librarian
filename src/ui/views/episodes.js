// The Missing episodes tab: for each series, the aired episodes it lacks,
// season by season. Evey has no request for a series or a season, so
// nothing here asks for one.
import { episodeCode, ranges } from "../../domain/format.js";
import { countWholeSeasons, isFlatSeason } from "../../domain/gaps.js";
import { tmdbEpisodeUrl, tmdbSeasonUrl } from "../../domain/links.js";
import { card, meta, rowCheck, title } from "../components/card.js";
import { button, chip } from "../components/controls.js";
import { icon } from "../components/icons.js";
import { catalogLinks, externalLink } from "../components/links.js";
import { add, h } from "../dom.js";
import { region } from "../reconcile.js";
import { listView } from "./list.js";

/** @typedef {import("../render.js").Context} Context */
/** @typedef {import("../render.js").Ui} Ui */
/** @typedef {import("../../domain/types.js").SeriesGap} SeriesGap */
/** @typedef {import("../../domain/types.js").SeasonGap} SeasonGap */
/** @typedef {import("../../domain/rows.js").SeriesRow} SeriesRow */

function episodeLine(ui, series, season, episode) {
  const code = episodeCode(episode.episode);
  return add(
    h("li"),
    h("span", "no", code),
    h("span", "et", episode.title || "-"),
    h("span", "muted", ui.date(episode.airDate)),
    Number(series.tmdbId) > 0 &&
      externalLink(ui, "TMDB", series.title + " S" + season.season + code, tmdbEpisodeUrl(series.tmdbId, season.season, episode.episode)),
  );
}

/**
 * One season: a line that says what is missing, unfolding to the episodes
 * when they have something to show. A native <details>: it opens with the
 * keyboard, and stays open across renders without any state of ours.
 * @param {Ui} ui
 * @param {SeriesGap} series
 * @param {SeasonGap} season
 */
function seasonRow(ui, series, season) {
  const { t } = ui;
  const episodes = season.episodes || [];
  const flat = isFlatSeason(season);
  const numbers = episodes.map((episode) => episode.episode);
  const name = t("season", season.season);
  const what = season.whole ? t("wholeSeason") : (numbers.length > 1 ? t("episodesWord") : t("episodeWord")) + " " + ranges(numbers);

  const row = flat ? h("div", "srow") : h("summary", "srow");
  add(
    row,
    add(h("span", "stog"), flat ? h("span", "gap") : icon("chev"), h("span", "sn", name), h("span", "sd", what)),
    episodes.length > 0 && chip(t("countMissing", episodes.length), "warn num"),
    add(h("span", "sact"), Number(series.tmdbId) > 0 && externalLink(ui, "TMDB", series.title + ", " + name, tmdbSeasonUrl(series.tmdbId, season.season))),
  );
  if (flat) return add(h("div", "season"), row);

  const details = add(h("details", "season"), row, add(h("ul", "eps"), ...episodes.map((episode) => episodeLine(ui, series, season, episode))));
  // The frame must grow and shrink with the season.
  details.addEventListener("toggle", ui.fit);
  return details;
}

/**
 * @param {Ui} ui
 * @param {SeriesRow} row
 */
function drawSeries(ui, row) {
  const { t, actions } = ui;
  const { key, series } = row;
  const id = series.seriesId;
  const wholes = countWholeSeasons(series);
  const el = card({
    label: row.title,
    check: rowCheck(ui, row),
    poster: ui.poster(id, "tv"),
    heading: [
      title(row.title, series.year),
      meta([
        row.missing > 0 && chip(t("episodesMissing", row.missing), "warn"),
        wholes > 0 && chip(t("seasonsMissing", wholes), "warn"),
        h("span", "", series.fromCatalog ? t("fromTmdb") : t("fromNumbering")),
        ...catalogLinks(ui, "tv", series),
      ]),
    ],
    actions: [
      button({ label: t("open"), icon: "open", variant: "ghost", aria: ui.named(t("openAria"), row.title), onClick: () => actions.openItem(id) }),
      button({ label: t("ignore"), icon: "hide", variant: "ghost", aria: ui.named(t("ignore"), row.title), onClick: () => actions.setAside(key) }),
    ],
  });
  return add(el, add(h("div", "seasons"), ...(series.seasons || []).map((season) => seasonRow(ui, series, season))));
}

/**
 * @param {Context} ctx
 * @returns {import("../reconcile.js").Part[]}
 */
export function episodesView(ctx) {
  const { ui, state, select } = ctx;
  const { t } = ui;
  return listView(ctx, select.current(state), {
    intro: t("introEpisodes"),
    empty: { kind: "good", icon: "okc", title: t("emptyEpisodes"), hint: t("emptyEpisodesHint") },
    unread: t("errorTitle"),
    unoffered: { title: t("gapsUnavailable"), hint: t("gapsUnavailableHint") },
    row: (row) => region(row.key, [ui, row], drawSeries),
  });
}
