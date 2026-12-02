// The report: what the last action of a tab did, at its top until it is
// dismissed or replaced. One component for every action: what went through,
// what still runs, what Evey left out, what failed and why, and Undo where
// there is a way back.
import { add, h } from "../dom.js";
import { region } from "../reconcile.js";
import { button, chip, iconButton, linkButton } from "./controls.js";
import { icon, spinner } from "./icons.js";

/** @typedef {import("../render.js").Context} Context */
/** @typedef {import("../render.js").Ui} Ui */
/** @typedef {import("../../state/state.js").ShownReport} ShownReport */

function headline(ui, report, done) {
  const { t } = ui;
  if (report.undone) return t("undone");
  if (report.failed.length) return t("reportMixed");
  switch (report.kind) {
    case "trash":
      return t("reportTrash", done.reduce((files, line) => files + line.count, 0));
    case "purge":
      return t("reportPurge", done.length, ui.size(report.freedBytes));
    case "restore":
      return t("reportRestore", done.length);
    case "request":
      return t("reportRequest", done.length);
    case "merge":
      return done.length ? t("reportMerge", done.length) : t("reportMergeNone");
    case "notDup":
      return t("reportNotDup", done.length);
    default:
      return t("reportIgnore", done.length);
  }
}

function doneText(ui, kind, line) {
  const { t } = ui;
  if (kind === "trash") return t("lineTrashed", line.count, ui.size(line.bytes));
  if (kind === "purge") return t("lineDeleted");
  if (kind === "restore") return t("lineRestored");
  if (kind === "request") return t("lineRequested");
  if (kind === "merge") return t("lineMerged");
  return t("lineSetAside");
}

function skipText(t, reason) {
  if (reason === "already_requested") return t("skipRequested");
  if (reason === "in_library") return t("skipInLibrary");
  if (reason === "conflict_episode") return t("skipEpisodeThere");
  if (reason === "conflict_path") return t("skipFileInWay");
  if (reason === "missing_file") return t("skipMissingFile");
  if (reason === "no_file") return t("skipNoFile");
  if (reason === "outside_library") return t("skipOutside");
  if (reason === "unreadable_name") return t("skipName");
  return t("skipUnknown");
}

function line(className, lead, title, why, action) {
  return add(h("li", className), lead, add(h("span"), h("b", "", title), h("span", "why", why)), action);
}

// An episode both folders have: the copy left behind can go to the trash.
function skipAction(ui, tab, one, canTrash) {
  if (!canTrash || one.skip !== "conflict_episode" || !one.episodeId || !one.path) return null;
  return button({
    label: ui.t("trashOne"),
    icon: "trash",
    variant: "dghost",
    aria: ui.named(ui.t("trashDuplicateAria"), one.title),
    host: ["trashEpisode", one.episodeId],
    onClick: () => ui.actions.trashEpisode(tab, one.episodeId),
  });
}

function footnote(ui, tab, report, canSeeTrash) {
  const { t } = ui;
  if (report.kind === "trash") {
    return add(h("span", "", t("trashFoot") + " "), canSeeTrash && linkButton(t("seeTrash"), () => ui.actions.selectTab("trash")));
  }
  if (report.kind === "request" && report.done.length) return h("span", "", report.automations ? t("requestFoot") : t("requestNoAutomation"));
  if (report.kind === "merge" && report.rescan) return h("span", "", t("mergeFootRescan"));
  if (report.kind === "merge" && report.done.length) return h("span", "", report.emptied ? t("mergeFootEmptied") : t("mergeFootKept"));
  return h("span");
}

/**
 * @param {Ui} ui
 * @param {string} tab the id of the tab the report is on
 * @param {ShownReport} report
 * @param {string} copying the ids of its moves still copying, as text
 * @param {boolean} canUndo
 * @param {boolean} canSeeTrash
 * @param {boolean} canTrash
 */
function drawReport(ui, tab, report, copying, canUndo, canSeeTrash, canTrash) {
  const { t } = ui;
  const still = new Set(copying.split("\n"));
  const running = report.pending.filter((one) => still.has(one.id));
  // A copy that reached the other disk since the report is a move like the others.
  const done = [...report.done, ...report.pending.filter((one) => !still.has(one.id))];
  const mixed = report.failed.length > 0;

  const panel = h("section", "panel report" + (mixed ? " mixed" : ""));
  panel.tabIndex = -1;
  panel.setAttribute("role", "status");
  panel.setAttribute("aria-live", "polite");
  const heading = h("h2", "", headline(ui, report, done));
  const chips = add(
    h("div", "rchips"),
    done.length > 0 && chip(t("countDone", done.length), "ok", icon("check")),
    running.length > 0 && chip(t("countRunning", running.length), "info", spinner()),
    report.skipped.length > 0 && chip(t("countSkipped", report.skipped.length)),
    mixed && chip(t("countFailed", report.failed.length), "err", icon("alert")),
  );
  const buttons = add(
    h("div", "rbtns"),
    canUndo && button({ label: t("undo"), icon: "undo", host: ["undo", tab], onClick: () => ui.actions.undo(tab) }),
    iconButton("x", t("dismissReport"), () => ui.actions.dismissReport(tab)),
  );
  add(panel, add(h("div", "rhead"), icon(mixed ? "alert" : "okc", "l"), add(h("div"), heading, !report.undone && chips), buttons));
  if (report.undone) return panel;

  const lines = add(
    h("ul", "rlines"),
    ...done.map((one) => line("done", icon("check"), one.title, doneText(ui, report.kind, one))),
    ...running.map((one) => line("prog", spinner(), one.title, t("copying") + ". " + t("copyingHint"))),
    ...report.skipped.map((one) => line("skip", icon("info"), one.title, skipText(t, one.skip), skipAction(ui, tab, one, canTrash))),
    ...report.failed.map((one) => line("fail", icon("alert"), one.title, one.reason)),
  );
  // Folded when everything went through; said in full otherwise.
  lines.hidden = !mixed && running.length === 0 && report.skipped.length === 0;
  const toggle = linkButton("", () => {
    lines.hidden = !lines.hidden;
    label();
    ui.fit();
  });
  function label() {
    toggle.textContent = lines.hidden ? t("details") : t("hideDetails");
    toggle.setAttribute("aria-expanded", String(!lines.hidden));
  }
  label();
  return add(panel, lines, add(h("div", "rfoot"), footnote(ui, tab, report, canSeeTrash), toggle));
}

/**
 * @param {Context} ctx
 * @param {import("../../tabs/index.js").TabDescriptor} tab
 * @returns {import("../reconcile.js").Part|null} null when the tab has no report
 */
export function reportPanel({ ui, state }, tab) {
  const report = state.reports[tab.id];
  if (!report) return null;
  const copying = report.pending.filter((one) => state.pending[one.id]).map((one) => one.id);
  // Undo waits for the copies to end: there is nothing whole to bring back before.
  const canUndo = !!report.undo && !report.undone && (report.undo.type === "setAside" || (state.canTrash && copying.length === 0));
  return region("report", [ui, tab.id, report, copying.join("\n"), canUndo, state.canListTrash, state.canTrash], drawReport);
}
