// Turns the state into the page. One call per state change; reconcile keeps
// every region that did not change.
import { blank, button, markBusy } from "./components/controls.js";
import { reportPanel } from "./components/report.js";
import { add, h } from "./dom.js";
import { childByKey, keyOf, reconcile, region } from "./reconcile.js";
import { tabBar, tabButtonId } from "./tabs.js";
import { loading } from "./views/list.js";

/**
 * What the regions are drawn with, the same for the whole visit: words,
 * formats, the actions, the posters. Nothing of the state: a region gets
 * what it shows as inputs (see reconcile.js).
 * @typedef {Object} Ui
 * @property {(key: string, ...args: any[]) => string} t
 * @property {(bytes: number|string) => string} size a size in the reader's units
 * @property {(quality: object, withHeight?: boolean) => string} quality
 * @property {(date?: string) => string} date
 * @property {(moment?: string) => string} ago "3 days ago", from now
 * @property {(action: string, title: string) => string} named the name of a
 *   button that many rows have, with the title of its row, for assistive tech
 * @property {import("../state/actions.js").Actions} actions
 * @property {(id: string, name: string) => HTMLElement} poster
 * @property {() => void} fit tells the host the page's height
 */

/**
 * What every view receives.
 * @typedef {Object} Context
 * @property {Ui} ui
 * @property {import("../state/state.js").State} state
 * @property {import("../state/selectors.js").Selectors} select
 */

const FOCUSABLE = "button, input, select, summary";

// Where the focus is, as keys from the mount down and a rank among the
// focusable elements of the innermost keyed region.
function focusPath(mount) {
  const active = mount.ownerDocument.activeElement;
  if (!active || !mount.contains(active) || active === mount) return null;
  const keys = [];
  let home = null;
  for (let node = active; node && node !== mount; node = node.parentNode) {
    const key = keyOf(node);
    if (key === undefined) continue;
    keys.unshift(key);
    if (!home) home = node;
  }
  if (!home) return null;
  return { active, keys, rank: [...home.querySelectorAll(FOCUSABLE)].indexOf(active) };
}

// A redrawn region took the focused button with it: hand the focus to the
// button at the same place in the new region, so the keyboard stays put.
function restoreFocus(mount, path) {
  if (!path || path.active.isConnected || path.rank < 0) return;
  let home = mount;
  for (const key of path.keys) {
    home = childByKey(home, key);
    if (!home) return;
  }
  const target = home.querySelectorAll(FOCUSABLE)[path.rank];
  if (target) target.focus();
}

function drawFailure(ui, reason) {
  const again = button({ label: ui.t("tryAgain"), icon: "retry", md: true, onClick: () => ui.actions.retry() });
  return blank({ kind: "bad", icon: "alert", title: ui.t("errorTitle"), hint: ui.t("errorHint"), more: [h("code", "", reason), again] });
}

// A re-read failed: what was read before stays, with this line above it.
function drawStale(ui, reason) {
  const el = add(h("p", "stale"), ui.t("staleRead") + " ", h("code", "", reason), " ");
  el.setAttribute("role", "status");
  return add(el, button({ label: ui.t("tryAgain"), icon: "retry", variant: "ghost", onClick: () => ui.actions.retry() }));
}

// The tab's page, under the report of its last action.
function panelParts(ctx, tab) {
  const { ui, state } = ctx;
  if (state.status === "loading") return [loading(ui)];
  if (state.status === "failed") return [region("failed", [ui, state.error], drawFailure)];
  return [state.stale && region("stale", [ui, state.stale], drawStale), reportPanel(ctx, tab), ...tab.view(ctx)].filter(Boolean);
}

function drawPanel(tab) {
  const el = h("div");
  el.setAttribute("role", "tabpanel");
  el.setAttribute("aria-labelledby", tabButtonId(tab));
  return el;
}

/**
 * @param {Object} deps
 * @param {HTMLElement} deps.mount the element the page owns, the frame's body
 * @param {import("../i18n/index.js").I18n} deps.i18n
 * @param {import("../state/actions.js").Actions} deps.actions
 * @param {import("../state/selectors.js").Selectors} deps.select
 * @param {(id: string, name: string) => HTMLElement} deps.poster
 * @param {(height: number) => void} deps.resize
 * @param {() => number} deps.clock milliseconds since the epoch
 * @returns {(state: import("../state/state.js").State) => void}
 */
export function createRenderer({ mount, i18n, actions, select, poster, resize, clock }) {
  const { t, size, quality, date } = i18n;
  /** @type {Ui} */
  const ui = {
    t,
    size,
    quality,
    date,
    ago: (moment) => i18n.ago(moment, clock()),
    named: (action, title) => t("named", action, title),
    actions,
    poster,
    fit: () => resize(mount.scrollHeight),
  };
  const reported = new Map();

  // A new report is where the eyes must go: it takes the focus, which
  // also scrolls it into view from the bottom of a long list.
  function announce(tab, report) {
    const id = report ? report.id : 0;
    if (id && id !== reported.get(tab)) {
      const el = mount.querySelector(".report");
      if (el) el.focus();
    }
    reported.set(tab, id);
  }

  return function render(state) {
    const ctx = { ui, state, select };
    const tab = select.current(state);
    const focus = focusPath(mount);
    // Each tab has its own panel, keyed by its id: two tabs may name a
    // region alike ("intro", "empty") without one being taken for the other.
    const panel = region("panel:" + tab.id, [tab], drawPanel, (el) => reconcile(el, panelParts(ctx, tab)));
    reconcile(mount, [region("page", [], () => h("div", "lb"), (page) => reconcile(page, [tabBar(ctx), panel]))]);
    markBusy(mount, state.busy);
    restoreFocus(mount, focus);
    announce(tab.id, state.reports[tab.id]);
    ui.fit();
  };
}
