// The page of a tab, for what every tab shares: what stands in while it is
// read or when it is empty, the toolbar, the selection bar, the rows drawn
// a screen at a time, and the line that brings back what was set aside.
import { blank, button, linkButton, notice } from "../components/controls.js";
import { markPicked } from "../components/card.js";
import { selectionBar } from "../components/selection-bar.js";
import { skeleton } from "../components/skeleton.js";
import { toolbar } from "../components/toolbar.js";
import { add, h } from "../dom.js";
import { createPool, reconcile, region } from "../reconcile.js";

/** @typedef {import("../render.js").Context} Context */
/** @typedef {import("../render.js").Ui} Ui */
/** @typedef {import("../reconcile.js").Part} Part */
/** @typedef {import("../../domain/rows.js").Row} Row */

// The rows that left a list wait here for a filter to be cleared or an
// order to be changed back: a few screens of them.
const POOLED = 150;
const pools = new WeakMap();

/** @param {Ui} ui @returns {Part} the shapes of a list, while it is read */
export function loading(ui) {
  return region("loading", [ui], (services) => skeleton(services.t("loading")));
}

const drawIntro = (text) => h("p", "intro", text);
const drawEmpty = (kind, name, title, hint) => blank({ kind, icon: name, title, hint });

function drawNoMatch(ui, query) {
  const { t } = ui;
  const clear = button({ label: t("clearFilter"), icon: "x", md: true, onClick: () => ui.actions.clearFilter() });
  return blank({ icon: "search", title: query ? t("noMatch", query) : t("noMatchFilter"), hint: t("noMatchHint"), more: [clear] });
}

function drawUnread(ui, title, reason) {
  const again = button({ label: ui.t("tryAgain"), icon: "retry", md: true, onClick: () => ui.actions.retry() });
  return blank({ kind: "bad", icon: "alert", title, hint: ui.t("errorHint"), more: [h("code", "", reason), again] });
}

function drawAsideLine(ui, text, keys) {
  return add(h("p", "foot", text + " "), linkButton(ui.t("showAgain"), () => ui.actions.restoreDismissed(keys.split("\n"))));
}

// The end of what is drawn of a long list. Coming near it draws the next
// rows; it is also a button, for a browser without the observer and for
// whoever would rather press.
const near =
  typeof IntersectionObserver === "function"
    ? new IntersectionObserver((entries) => entries.forEach((entry) => entry.isIntersecting && entry.target.click()), { rootMargin: "800px" })
    : null;

function drawMore(ui, left) {
  const el = button({ label: ui.t("showMore", left), icon: "chev", variant: "ghost", md: true, onClick: () => ui.actions.showMore() });
  el.classList.add("more");
  if (near) near.observe(el);
  return el;
}

function drawRows(className, role) {
  const el = h("div", className);
  if (role) el.setAttribute("role", role);
  pools.set(el, createPool(POOLED));
  return el;
}

/**
 * @param {Context} ctx
 * @param {import("../../tabs/index.js").TabDescriptor} tab
 * @param {Object} spec
 * @param {string} [spec.intro] the sentence that says what the tab lists
 * @param {{kind?: string, icon: string, title: string, hint: string}} spec.empty what stands for a tab with no row
 * @param {string} spec.unread the title of the failure when the tab's source could not be read
 * @param {{title: string, hint: string}} [spec.unoffered] said instead, when the source is one Evey does not give here
 * @param {(row: Row) => Part} spec.row the region of one row; its box is patched here
 * @param {{className: string, role?: string, head?: Part}} [spec.list] the element the rows sit in, and a first line in it
 * @param {Part[]} [spec.before] regions between the intro and the toolbar
 * @param {{id: string, name: string}[]|null} [spec.libraries]
 * @param {Part[]} [spec.after] regions under the list
 * @returns {Part[]}
 */
export function listView(ctx, tab, { intro, empty, unread, unoffered, row, list = { className: "rows" }, before = [], libraries = null, after = [] }) {
  const { ui, state, select } = ctx;
  const source = tab.source(state);
  if (!source) return [loading(ui)];
  if (source.error) {
    if (unoffered) return [region("unoffered", [unoffered.title, unoffered.hint], notice)];
    return [region("unread", [ui, unread, source.error], drawUnread)];
  }

  const parts = [];
  const all = select.summary(state, tab.id);
  if (all.count === 0) parts.push(region("empty", [empty.kind || "", empty.icon, empty.title, empty.hint], drawEmpty));
  else {
    const rows = select.visible(state, tab.id);
    const drawn = rows.slice(0, state.shown);
    if (intro) parts.push(region("intro", [intro], drawIntro));
    parts.push(...before, toolbar(ctx, tab, libraries), selectionBar(ctx, tab));
    const regions = drawn.map((one) => {
      const part = row(one);
      return { ...part, patch: (el) => markPicked(el, !!state.selection[one.key]) };
    });
    // The list stays in the page even when the filter finds nothing: the
    // rows it set aside are there when the filter is cleared.
    const children = [rows.length > 0 && list.head, ...regions].filter(Boolean);
    parts.push(region("rows", [list.className, list.role], drawRows, (el) => reconcile(el, children, pools.get(el))));
    if (rows.length === 0) parts.push(region("no-match", [ui, (state.query[tab.id] || "").trim()], drawNoMatch));
    if (rows.length > drawn.length) parts.push(region("more", [ui, rows.length - drawn.length], drawMore));
  }
  if (tab.aside) {
    const keys = Object.keys(state.dismissed).filter(tab.aside.owns);
    if (keys.length) parts.push(region("set-aside", [ui, tab.aside.line(ui.t, keys.length), keys.join("\n")], drawAsideLine));
  }
  return [...parts, ...after];
}
