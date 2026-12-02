// The Duplicates tab: each group of copies with its quality side by side,
// the copy to keep marked, the spares offered to the trash.
import { splitPath } from "../../domain/format.js";
import { seriesFiles, sortCopies } from "../../domain/plan.js";
import { mergeSources } from "../../domain/rows.js";
import { resolutionTier } from "../../domain/quality.js";
import { SERIES } from "../../domain/types.js";
import { card, meta, pathLine, rowCheck, title } from "../components/card.js";
import { button } from "../components/controls.js";
import { icon } from "../components/icons.js";
import { catalogLinks } from "../components/links.js";
import { add, h } from "../dom.js";
import { region } from "../reconcile.js";
import { listView } from "./list.js";

/** @typedef {import("../render.js").Context} Context */
/** @typedef {import("../render.js").Ui} Ui */
/** @typedef {import("../../domain/types.js").MediaItem} MediaItem */
/** @typedef {import("../../domain/rows.js").DuplicateRow} DuplicateRow */

// More ink for more pixels, and no hue: the badge holds on any theme.
const RESOLUTION_BADGE = {
  "4k": { text: "4K", className: "r4" },
  "1080p": { text: "1080p", className: "r3" },
  "720p": { text: "720p", className: "r2" },
  sd: { text: "SD", className: "r1" },
  unknown: { text: "?", className: "r1" },
};

const isSeries = (item) => String(item.type) === SERIES;

function location(ui, item) {
  if (item.filePath) return pathLine(item.filePath);
  return h("div", "path", ui.t("noPath"));
}

/**
 * One entry of a series Evey holds twice: what tells it from the other is
 * its folder and how much it holds, never a quality. Nothing to trash: the
 * cure is to bring the episodes together.
 * @param {Ui} ui
 * @param {DuplicateRow} row
 * @param {MediaItem} item
 * @param {number} rank its place among the entries, to name one in the buttons
 * @param {boolean} canMerge the other entries can be brought into this one
 */
function seriesEntry(ui, row, item, rank, canMerge) {
  const { t, actions } = ui;
  const files = seriesFiles(item);
  const name = row.title + " #" + rank;
  const folder = h("div", "path", files ? files.folder : t("folder"));
  if (files) folder.title = files.folder;
  return add(
    h("div", "copy"),
    add(h("span", "res r1"), icon("tv")),
    add(h("div", "cinfo"), h("div", "cline", files ? t("seasonsCount", files.seasons) + " · " + t("episodesCount", files.episodes) : t("entryRank", rank)), folder),
    h("div", "size", (files && ui.size(files.size)) || "-"),
    add(
      h("div", "ract"),
      button({ label: t("open"), icon: "open", variant: "ghost", aria: ui.named(t("openAria"), name), onClick: () => actions.openItem(item.id) }),
      canMerge &&
        button({
          label: t("mergeHere"),
          icon: "merge",
          // The fuller entry comes first: the choice that moves the least.
          variant: rank === 1 ? "strong" : "ghost",
          aria: ui.named(t("mergeHereAria"), files.folder),
          host: ["mergeSeries", item.id],
          onClick: () => actions.mergeSeries(row.key, item.id),
        }),
    ),
  );
}

// "HEVC · 18.2 Mb/s · FLAC 2.0", each part whole: a narrow row breaks after
// a dot, never before one.
function qualityParts(ui, item) {
  const text = ui.quality(item.quality, false) || (item.year ? String(item.year) : "-");
  const pieces = text.split(" · ");
  return add(h("span", "q"), ...pieces.map((piece, i) => h("span", "", i < pieces.length - 1 ? piece + " ·" : piece)));
}

/**
 * One copy: resolution badge, quality and path, size, its buttons. The
 * buttons carry the keys of the row and of the copy, nothing more.
 * @param {Ui} ui
 * @param {DuplicateRow} row
 * @param {MediaItem} item
 * @param {number} rank its place among the copies, to name one that has no file
 * @param {boolean} canTrash
 */
function copyRow(ui, row, item, rank, canTrash) {
  const { t, actions } = ui;
  const { key } = row;
  const { id } = item;
  const kept = row.plan.best.has(id);
  const badge = RESOLUTION_BADGE[resolutionTier(item.quality)];
  const file = item.filePath ? splitPath(item.filePath).file : row.title + " #" + rank;

  // "Best copy" only for the copy the ranking chose: a copy kept by hand says so.
  const tag = kept && add(h("span", "tag"), icon("star"), row.chosen ? t("keptCopy") : t("bestCopy"));
  const buttons = add(
    h("div", "ract"),
    button({ label: t("open"), icon: "open", variant: "ghost", aria: ui.named(t("openAria"), file), onClick: () => actions.openItem(id) }),
    row.plan.spares.includes(item) &&
      button({ label: t("keepThis"), icon: "star", variant: "ghost", aria: ui.named(t("keepThis"), file), onClick: () => actions.keepCopy(key, id) }),
    canTrash &&
      item.filePath &&
      !kept &&
      button({
        label: t("trashOne"),
        icon: "trash",
        variant: "dghost",
        aria: ui.named(t("trashAria"), file),
        host: ["trashCopy", id],
        onClick: () => actions.trashCopy(key, id),
      }),
  );
  const el = add(
    h("div", "copy" + (kept ? " best" : "")),
    h("span", "res " + badge.className, badge.text),
    add(h("div", "cinfo"), add(h("div", "cline"), qualityParts(ui, item), tag), location(ui, item)),
    h("div", "size", ui.size(item.fileSize) || "-"),
    buttons,
  );
  // Its move to the trash never ended: said where the copy is, with the
  // button to try again beside it.
  if (row.stalled.includes(id)) add(el, add(h("div", "rowmsg"), icon("alert"), h("span", "", t("moveStalled"))));
  return el;
}

/**
 * @param {Ui} ui
 * @param {DuplicateRow} row
 * @param {boolean} canTrash
 * @param {boolean} canMerge
 */
function drawGroup(ui, row, canTrash, canMerge) {
  const { t, actions } = ui;
  const { key, group, plan } = row;
  const lead = group.entries[0];
  const others = plan.spares.length;
  // Any copy may be the one Evey matched to TMDB.
  const identified = group.entries.find((entry) => entry.tmdbId || entry.imdbId) || lead;
  const series = isSeries(lead);

  const el = card({
    label: row.title,
    check: rowCheck(ui, row),
    poster: ui.poster(lead.id, "film"),
    heading: [
      title(row.title, lead.year),
      meta([
        h("span", "", series ? t("entries", group.entries.length) : t("copies", group.entries.length)),
        row.bytes > 0 && h("b", "num", t("toRecover", ui.size(row.bytes))),
        ...catalogLinks(ui, series ? "tv" : "movie", { ...identified, title: row.title }),
      ]),
    ],
    actions: [
      button({ label: t("notDup"), icon: "neq", variant: "ghost", aria: ui.named(t("notDup"), row.title), onClick: () => actions.setAside(key) }),
      canTrash &&
        others > 0 &&
        button({
          label: row.chosen ? t("keepChosen", others) : t("keepBest", others),
          icon: "star",
          aria: ui.named(row.chosen ? t("keepChosen", others) : t("keepBest", others), row.title),
          host: ["trashSpares", key],
          onClick: () => actions.trashSpares(key),
        }),
    ],
  });
  const copies = sortCopies(group.entries);
  if (series) {
    // Said before the entries: what the finding is and what cures it.
    const known = copies.some((copy) => seriesFiles(copy));
    const offers = (copy) => canMerge && mergeSources(row, copy.id).length > 0;
    const note = !known ? t("seriesTwice") : copies.some(offers) ? t("seriesSplit") + " " + t("seriesMerge") : t("seriesSplit") + " " + t("seriesByHand");
    add(el, add(h("p", "gnote"), icon("info"), h("span", "", note)));
    return add(el, add(h("div", "copies"), ...copies.map((copy, i) => seriesEntry(ui, row, copy, i + 1, offers(copy)))));
  }
  return add(el, add(h("div", "copies"), ...copies.map((copy, i) => copyRow(ui, row, copy, i + 1, canTrash))));
}

const drawHint = (text) => h("p", "foot", text);

/**
 * @param {Context} ctx
 * @returns {import("../reconcile.js").Part[]}
 */
export function duplicatesView(ctx) {
  const { ui, state, select } = ctx;
  const { t } = ui;
  const tab = select.current(state);
  // What Evey lists, less the copies still on their way to the trash.
  const scanned = state.items.length - Object.keys(state.pending).length;
  const summary = select.summary(state, tab.id);
  return listView(ctx, tab, {
    intro: t("introDups", scanned),
    empty: { kind: "good", icon: "okc", title: t("emptyDups"), hint: t("emptyDupsHint", scanned) },
    unread: t("errorTitle"),
    row: (row) => region(row.key, [ui, row, state.canTrash, state.canMerge], drawGroup),
    after: summary && summary.pathless ? [region("no-path-hint", [t("noPathHint")], drawHint)] : [],
  });
}
