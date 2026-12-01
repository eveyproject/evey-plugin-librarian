// The bar that switches between the tabs. Built once and patched in place,
// so the tab just clicked keeps the focus.
import { icon } from "./components/icons.js";
import { add, h } from "./dom.js";
import { region } from "./reconcile.js";

/** @typedef {import("./render.js").Context} Context */

/** The id of a tab's button, which its panel is labelled by. */
export const tabButtonId = (tab) => "lb-tab-" + tab.id;

// Left and right walk the tabs, Home and End jump to the ends.
function walk(ev, bar) {
  const buttons = [...bar.children];
  const at = buttons.indexOf(ev.target);
  const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: buttons.length - 1 }[ev.key];
  if (at < 0 || to === undefined) return;
  ev.preventDefault();
  const next = buttons[(to + buttons.length) % buttons.length];
  next.focus();
  next.click();
}

function drawBar(ui, ...tabs) {
  const bar = h("div", "tabs");
  bar.setAttribute("role", "tablist");
  bar.style.setProperty("--lb-tabs", String(tabs.length));
  bar.onkeydown = (ev) => walk(ev, bar);
  for (const tab of tabs) {
    const el = add(h("button", "tab"), icon(tab.icon, "l"), h("span", "tl", tab.label(ui.t)), h("span", "ts"), h("span", "tn num"));
    el.type = "button";
    el.id = tabButtonId(tab);
    el.setAttribute("role", "tab");
    el.onclick = () => ui.actions.selectTab(tab.id);
    bar.appendChild(el);
  }
  return bar;
}

// The figure on each tab and the line under its name; "-" while unread.
function patchBar(bar, { ui, state, select }, tabs) {
  const selected = select.current(state);
  tabs.forEach((tab, i) => {
    const el = bar.children[i];
    const on = tab === selected;
    el.setAttribute("aria-selected", String(on));
    // One stop in the tab order: the arrows move between the tabs.
    el.tabIndex = on ? 0 : -1;
    const summary = state.status === "ready" ? select.summary(state, tab.id) : null;
    el.querySelector(".ts").textContent = summary ? tab.adds(ui, summary.total) : "";
    el.querySelector(".tn").textContent = summary ? String(summary.count) : "-";
  });
}

/**
 * @param {Context} ctx
 * @returns {import("./reconcile.js").Part}
 */
export function tabBar(ctx) {
  const tabs = ctx.select.offered(ctx.state);
  return region("tabs", [ctx.ui, ...tabs], drawBar, (bar) => patchBar(bar, ctx, tabs));
}
