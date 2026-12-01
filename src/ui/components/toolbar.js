// The toolbar of a list: a filter typed by hand, an order, and where the
// rows have one, a library. Native controls only: the frame has no viewport
// of its own to anchor a custom dropdown to.
import { add, h } from "../dom.js";
import { region } from "../reconcile.js";
import { iconButton } from "./controls.js";
import { icon } from "./icons.js";

/** @typedef {import("../render.js").Context} Context */
/** @typedef {import("../render.js").Ui} Ui */

function select(className, name, label, choices, onChange) {
  const el = h("select");
  el.setAttribute("aria-label", label);
  for (const [id, text] of choices) {
    const option = h("option", "", text);
    option.value = id;
    el.appendChild(option);
  }
  el.onchange = () => onChange(el.value);
  return add(h("label", "sel " + className), icon(name), el);
}

/**
 * @param {Ui} ui
 * @param {import("../../tabs/index.js").TabDescriptor} tab
 * @param {{id: string, name: string}[]|null} libraries
 */
function drawToolbar(ui, tab, libraries) {
  const { t, actions } = ui;
  const input = h("input");
  input.type = "search";
  input.placeholder = tab.filter(t);
  input.setAttribute("aria-label", tab.filter(t));
  input.oninput = () => actions.setQuery(input.value);
  const clear = iconButton("x", t("clearFilter"), () => {
    actions.setQuery("");
    input.focus();
  });
  clear.classList.add("clr");
  return add(
    h("div", "tools"),
    add(h("div", "field"), icon("search"), input, clear),
    libraries && select("by-library", "lib", t("library"), [["", t("allLibraries")], ...libraries.map((one) => [one.id, one.name])], actions.setLibrary),
    select("by-order", "sort", t("sort"), tab.sorts.map((sort) => [sort.id, sort.label(t)]), actions.setSort),
  );
}

/**
 * Drawn once and patched in place: the field keeps its focus and its caret
 * while the list under it follows what is typed.
 * @param {Context} ctx
 * @param {import("../../tabs/index.js").TabDescriptor} tab
 * @param {{id: string, name: string}[]|null} [libraries] the libraries to narrow to, when there are several
 * @returns {import("../reconcile.js").Part}
 */
export function toolbar({ ui, state }, tab, libraries = null) {
  return region("tools", [ui, tab, libraries], drawToolbar, (el) => {
    const query = state.query[tab.id] || "";
    const input = el.querySelector("input");
    if (input.value !== query) input.value = query;
    el.querySelector(".clr").hidden = !query;
    el.querySelector(".by-order select").value = state.sort[tab.id] || tab.sorts[0].id;
    if (libraries) el.querySelector(".by-library select").value = state.library;
  });
}
