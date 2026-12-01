// The selection bar: one row at the top of a list, the same height idle and
// active. Idle it selects everything the filter shows and says what the
// list holds; active it counts, sums up and offers the tab's bulk actions,
// and sticks to the top of the frame while the list scrolls under it.
import { add, h } from "../dom.js";
import { region } from "../reconcile.js";
import { button, checkbox, setChecked } from "./controls.js";

/** @typedef {import("../render.js").Context} Context */
/** @typedef {import("../render.js").Ui} Ui */

/**
 * @param {Ui} ui
 * @param {import("../../tabs/index.js").TabDescriptor} tab
 * @param {number} shown the rows the filter shows
 * @param {number} picked those selected
 * @param {string} sum what the selection, or the list, adds up to
 * @param {string} offered the indexes of the tab's bulk actions on offer, as text
 */
function drawBar(ui, tab, shown, picked, sum, offered) {
  const { t, actions } = ui;
  const on = picked > 0;
  const bar = h("div", "selbar" + (on ? " on" : ""));
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", t("selection"));
  const all = checkbox({ label: on ? tab.selected(t, picked) : t("selectAll", shown), disabled: shown === 0, onChange: () => actions.toggleAllSelected() });
  setChecked(all, on && picked === shown, on);
  all.lastChild.setAttribute("aria-live", "polite");
  add(bar, all, h("span", "sum num" + (on ? "" : " idle"), sum));
  if (!on) return bar;

  const clear = button({ label: t("clear"), icon: "x", variant: "ghost", onClick: () => actions.clearSelection() });
  clear.classList.add("clearsel");
  const bulk = [...offered].map((index) => tab.bulk[Number(index)]);
  return add(
    bar,
    clear,
    add(
      h("div", "acts"),
      ...bulk.map((one) =>
        // What the action acts on is the selection of the moment it runs:
        // the button only names it.
        button({ label: one.label(t), icon: one.icon, variant: one.variant, md: true, host: one.host && [one.run, ""], onClick: () => actions[one.run]() }),
      ),
    ),
  );
}

/**
 * @param {Context} ctx
 * @param {import("../../tabs/index.js").TabDescriptor} tab
 * @returns {import("../reconcile.js").Part}
 */
export function selectionBar({ ui, state, select }, tab) {
  const summary = select.selection(state);
  const picked = select.picked(state);
  const sum = summary.picked ? tab.adds(ui, summary.total) : tab.holds(ui, summary.shown, summary.total);
  const offered = tab.bulk.map((one, index) => (!one.offered || one.offered(state, picked) ? index : "")).join("");
  return region("selbar", [ui, tab, summary.shown, summary.picked, sum, offered], drawBar);
}
