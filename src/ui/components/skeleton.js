// What stands for a list while it is read: the shapes of the toolbar, the
// selection bar and three cards, so the page does not jump when it comes.
import { add, h } from "../dom.js";

function bone(style) {
  const el = h("div", "sk");
  el.style.cssText = style;
  return el;
}

function ghostCard(rank) {
  const el = h("div", "card");
  el.setAttribute("aria-hidden", "true");
  const lines = add(h("div", "skcol"), bone("height:16px;width:" + (38 - rank * 8) + "%"), bone("height:12px;width:" + (24 + rank * 4) + "%"));
  const copies = add(h("div", "skrows"), bone("height:44px"), bone("height:44px"));
  return add(el, add(h("div", "skrow"), bone("width:18px;height:18px"), bone("width:40px;height:60px"), lines, bone("width:150px;height:32px")), copies);
}

/**
 * @param {string} label said to assistive tech in place of the shapes
 * @returns {HTMLElement}
 */
export function skeleton(label) {
  const said = h("p", "sr", label);
  said.setAttribute("role", "status");
  return add(
    h("div"),
    said,
    bone("height:14px;width:min(420px,80%);margin:2px 0 14px"),
    add(h("div", "tools"), bone("height:36px;width:min(340px,100%)"), bone("height:36px;width:200px")),
    bone("height:52px;margin:0 0 12px;border-radius:12px"),
    ghostCard(0),
    ghostCard(1),
    ghostCard(2),
  );
}
