// The Incomplete sagas tab: the released films each started saga lacks,
// from TMDB, each one a request away; and the holes read from the numbers
// in the titles.
import { yearOf } from "../../domain/format.js";
import { tmdbCollectionUrl, tmdbUrl } from "../../domain/links.js";
import { isRequested } from "../../domain/requests.js";
import { card, meta, rowCheck, title } from "../components/card.js";
import { button, chip, stateTag } from "../components/controls.js";
import { externalLink } from "../components/links.js";
import { add, h } from "../dom.js";
import { region } from "../reconcile.js";
import { listView } from "./list.js";

/** @typedef {import("../render.js").Context} Context */
/** @typedef {import("../render.js").Ui} Ui */
/** @typedef {import("../../domain/rows.js").SagaRow} SagaRow */
/** @typedef {import("../../domain/rows.js").HoleRow} HoleRow */

const requested = (ui) => stateTag("clock", ui.t("requested"), ui.t("requestedAria"));

function ignoreButton(ui, row) {
  const { key } = row;
  return button({ label: ui.t("ignore"), icon: "hide", variant: "ghost", aria: ui.named(ui.t("ignore"), row.title), onClick: () => ui.actions.setAside(key) });
}

// One segment per film of the saga, the owned ones filled; the words beside
// it say the same.
function meter(ui, owned, total) {
  const segments = h("span", "segs");
  segments.setAttribute("aria-hidden", "true");
  for (let i = 0; i < total; i++) segments.appendChild(h("i", i < owned ? "own" : ""));
  return [segments, h("span", "", ui.t("owned", owned, total))];
}

// A film Evey answered for is not asked for again: requested, it says so;
// left out (already in a library), it offers nothing.
function missingFilm(ui, row, film, canRequest) {
  const { t, actions } = ui;
  const { key } = row;
  const tmdbId = Number(film.tmdbId);
  const year = yearOf(film.releaseDate);
  const control = isRequested(film)
    ? requested(ui)
    : canRequest &&
      row.requestable.includes(film) &&
      button({
        label: t("request"),
        icon: "send",
        variant: "ghost",
        aria: ui.named(t("request"), film.title),
        host: ["requestFilm", String(tmdbId)],
        onClick: () => actions.requestFilm(key, tmdbId),
      });
  return add(
    h("div", "tile"),
    ui.poster(film.posterUrl ? "catalog:" + film.posterUrl : "", "film"),
    h("div", "t", film.title),
    add(h("div", "m"), year && h("span", "num", year), externalLink(ui, "TMDB", film.title, tmdbUrl("movie", { tmdbId, title: film.title, year }))),
    add(h("div", "ta"), control),
  );
}

/**
 * @param {Ui} ui
 * @param {SagaRow} row
 * @param {boolean} canRequest
 */
function drawSaga(ui, row, canRequest) {
  const { t, actions } = ui;
  const { key, saga, requestable } = row;
  const films = saga.missing || [];
  const el = card({
    label: row.title,
    check: rowCheck(ui, row),
    poster: ui.poster(saga.posterItemId || "", "saga"),
    heading: [
      title(row.title),
      add(
        h("div", "prog"),
        ...meter(ui, saga.owned, saga.owned + films.length),
        chip(t("countMissing", films.length), "warn"),
        Number(saga.tmdbId) > 0 && externalLink(ui, "TMDB", row.title, tmdbCollectionUrl(saga.tmdbId)),
      ),
    ],
    actions: [
      ignoreButton(ui, row),
      canRequest &&
        requestable.length > 0 &&
        button({
          label: t("requestMissing", requestable.length),
          icon: "send",
          aria: ui.named(t("requestMissing", requestable.length), row.title),
          host: ["requestSaga", key],
          onClick: () => actions.requestSaga(key),
        }),
      films.length > 0 && films.every(isRequested) && requested(ui),
    ],
  });
  return add(el, add(h("div", "tiles"), ...films.map((film) => missingFilm(ui, row, film, canRequest))));
}

/**
 * @param {Ui} ui
 * @param {HoleRow} row
 */
function drawHole(ui, row) {
  const { t } = ui;
  const { hole } = row;
  const { id } = hole.sample;
  return card({
    label: row.title,
    check: rowCheck(ui, row),
    poster: ui.poster(id, "film"),
    heading: [
      title(row.title, hole.sample.year),
      meta([chip(t("holeMissing", hole.missing), "warn"), h("span", "", t("holeOwned", hole.have)), h("span", "", t("fromTitles"))]),
    ],
    actions: [
      button({ label: t("open"), icon: "open", variant: "ghost", aria: ui.named(t("openAria"), row.title), onClick: () => ui.actions.openItem(id) }),
      ignoreButton(ui, row),
    ],
  });
}

/**
 * @param {Context} ctx
 * @returns {import("../reconcile.js").Part[]}
 */
export function sagasView(ctx) {
  const { ui, state, select } = ctx;
  const { t } = ui;
  return listView(ctx, select.current(state), {
    intro: t("introSagas"),
    empty: { kind: "good", icon: "okc", title: t("emptySagas"), hint: t("emptySagasHint") },
    unread: t("errorTitle"),
    unoffered: { title: t("gapsUnavailable"), hint: t("gapsUnavailableHint") },
    row: (row) => (row.saga ? region(row.key, [ui, row, state.canRequest], drawSaga) : region(row.key, [ui, row], drawHole)),
  });
}
