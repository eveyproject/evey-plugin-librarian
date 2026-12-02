// The page's one stylesheet, assembled from the block each component keeps
// beside it: the tokens, the base, then the components and the views.
//
// Media queries measure the frame, so they act as container queries: 900px
// folds the rows, 640px is a phone.
import { css as card } from "./components/card.css.js";
import { css as controls } from "./components/controls.css.js";
import { css as report } from "./components/report.css.js";
import { css as selectionBar } from "./components/selection-bar.css.js";
import { css as skeleton } from "./components/skeleton.css.js";
import { css as toolbar } from "./components/toolbar.css.js";
import { css as base } from "./styles/base.css.js";
import { css as tokens } from "./styles/tokens.css.js";
import { css as tabs } from "./tabs.css.js";
import { css as duplicates } from "./views/duplicates.css.js";
import { css as episodes } from "./views/episodes.css.js";
import { css as sagas } from "./views/sagas.css.js";
import { css as trash } from "./views/trash.css.js";

export const CSS = [tokens, base, controls, tabs, toolbar, selectionBar, card, report, skeleton, duplicates, sagas, episodes, trash].join("");

/** Adds the stylesheet to the document, once at start. */
export function injectStyles(doc) {
  const style = doc.createElement("style");
  style.textContent = CSS;
  doc.head.appendChild(style);
}
