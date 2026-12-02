// The Trash tab: what the library trash folders hold, each file a click
// from going back or from leaving the disk. Deleting always goes through
// Evey's own confirmation; a bulk restore, which Evey does not confirm, is
// reviewed here first.
import { splitPath } from "../../domain/format.js";
import { pathLine, rowCheck } from "../components/card.js";
import { button, iconButton } from "../components/controls.js";
import { icon } from "../components/icons.js";
import { add, h } from "../dom.js";
import { region } from "../reconcile.js";
import { listView } from "./list.js";

/** @typedef {import("../render.js").Context} Context */
/** @typedef {import("../render.js").Ui} Ui */
/** @typedef {import("../../domain/rows.js").TrashRow} TrashRow */

const tagged = (name, text) => add(h("span", "only-n"), icon(name), text);

// Why the file is here, in Evey's record of it: the copy kept instead when
// there is one, and who sent it. Nothing for a file Evey kept no record of.
function reasonLine(ui, file) {
  const { t } = ui;
  const why = { duplicate: t("whyDuplicate"), duplicate_episode: t("whyDuplicateEpisode"), manual: t("whyManual") }[file.reason || ""];
  if (!why && !file.trashedBy) return null;
  const kept = file.keptPath ? splitPath(file.keptPath).file : "";
  const el = add(h("div", "why"), icon(why ? "info" : "clock"), h("span", "", [why || t("whyUnknown"), kept && t("whyKept", kept), file.trashedBy && t("whyBy", file.trashedBy)].filter(Boolean).join(" · ")));
  if (file.keptPath) el.title = file.keptPath;
  return el;
}

function drawSummary(ui, count, total, canPurge) {
  const { t } = ui;
  return add(
    h("div", "tsum"),
    add(h("div"), h("div", "big num", t("trashHead", count, total)), h("p", "", t("trashHint"))),
    canPurge &&
      button({ label: t("emptyTrash", total), icon: "trash", variant: "dline", md: true, host: ["emptyTrash", ""], onClick: () => ui.actions.emptyTrash() }),
  );
}

function drawHead(ui) {
  const { t } = ui;
  const el = add(h("div", "trow thead"), h("span"), h("span"), h("span", "", t("colFile")), h("span", "", t("colLibrary")), h("span", "", t("colWhen")), h("span", "size", t("colSize")), h("span"));
  el.setAttribute("aria-hidden", "true");
  return el;
}

/**
 * @param {Ui} ui
 * @param {TrashRow} row
 * @param {boolean} canPurge
 */
function drawFile(ui, row, canPurge) {
  const { t, actions } = ui;
  const { key, file } = row;
  const when = ui.ago(file.trashedAt);
  const el = h("div", "trow");
  el.setAttribute("role", "listitem");
  return add(
    el,
    rowCheck(ui, row),
    ui.poster(file.hasPoster ? "trash:" + file.trashedPath : "", file.itemType === "episode" ? "tv" : "film"),
    add(
      h("div", "tfile"),
      h("div", "tt", row.title),
      // Named by the film or episode: its file name is said with its folder.
      pathLine(file.originalPath, row.title === row.name),
      reasonLine(ui, file),
      add(
        h("div", "sub"),
        tagged("lib", file.libraryName),
        when && tagged("clock", when),
        file.companions > 0 && add(h("span"), icon("file"), t("companions", file.companions)),
      ),
    ),
    h("span", "c lib", file.libraryName),
    h("span", "c when", when),
    h("span", "size", ui.size(file.size) || "-"),
    add(
      h("div", "ract"),
      button({ label: t("restore"), icon: "restore", aria: ui.named(t("restore"), row.title), host: ["restoreFile", key], onClick: () => actions.restoreFile(key) }),
      canPurge &&
        button({
          label: t("delete"),
          icon: "trash",
          variant: "dghost",
          aria: ui.named(t("deleteAria"), row.title),
          host: ["purgeFile", key],
          onClick: () => actions.purgeFile(key),
        }),
    ),
  );
}

/**
 * What a bulk restore will put back, before it does: Evey asks nothing for
 * a restore, so the page does. The rows are only shown: what is restored
 * is the selection of the moment the button is pressed.
 * @param {Ui} ui
 * @param {...TrashRow} picked
 */
function drawReview(ui, ...picked) {
  const { t, actions } = ui;
  const panel = h("section", "panel");
  panel.setAttribute("aria-label", t("reviewRestore", picked.length));
  const rows = picked.map((row) => {
    const { key } = row;
    return add(
      h("div", "rvr"),
      add(h("div"), h("div", "t", row.title), pathLine(row.file.originalPath, true)),
      h("div", "size", ui.size(row.file.size) || "-"),
      iconButton("x", ui.named(t("leaveOut"), row.title), () => actions.toggleSelected(key)),
    );
  });
  return add(
    panel,
    h("h2", "", t("reviewRestore", picked.length)),
    h("p", "lead", t("reviewRestoreLead")),
    add(h("div", "rv"), ...rows),
    add(h("p", "note"), icon("info"), h("span", "", t("reviewRestoreNote"))),
    add(
      h("div", "pacts"),
      button({ label: t("back"), variant: "ghost", md: true, onClick: () => actions.closeReview() }),
      button({ label: t("confirmRestore", picked.length), icon: "restore", variant: "primary", md: true, host: ["restorePicked", ""], onClick: () => actions.restorePicked() }),
    ),
  );
}

/**
 * @param {Context} ctx
 * @returns {import("../reconcile.js").Part[]}
 */
export function trashView(ctx) {
  const { ui, state, select } = ctx;
  const { t } = ui;
  const tab = select.current(state);
  const picked = select.picked(state);
  if (state.review === "restore" && picked.length) return [region("review", [ui, ...picked], drawReview)];

  const summary = select.summary(state, tab.id);
  return listView(ctx, tab, {
    empty: { icon: "trash", title: t("emptyTrashTitle"), hint: t("emptyTrashHint") },
    unread: t("trashUnreadable"),
    before: summary ? [region("summary", [ui, summary.count, ui.size(summary.total), state.canPurge], drawSummary)] : [],
    libraries: summary && summary.libraries.length > 1 ? summary.libraries : null,
    list: { className: "tlist", role: "list", head: region("head", [ui], drawHead) },
    row: (row) => region(row.key, [ui, row, state.canPurge], drawFile),
  });
}
