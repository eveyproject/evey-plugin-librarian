// Librarian - the admin page. Wiring only: the bridge to the host, the
// store, the selectors, the actions and the renderer are built here and
// tied together around the list of tabs. What each does lives in its own
// layer:
//   domain/  pure rules (duplicates, sagas, quality, plan, rows, reports)
//   bridge/  the host calls, behind one object, and what a refusal means
//   state/   the store, the selectors, the actions
//   tabs/    one descriptor per tab: what it lists, sorts, adds up and offers
//   i18n/    the messages and the formats of a locale
//   ui/      the views, from state to DOM
import { createBridge } from "./bridge/bridge.js";
import { createI18n } from "./i18n/index.js";
import { createActions } from "./state/actions.js";
import { createSelectors } from "./state/selectors.js";
import { initialState } from "./state/state.js";
import { createStore } from "./state/store.js";
import { TABS } from "./tabs/index.js";
import { createPosters } from "./ui/components/poster.js";
import { createRenderer } from "./ui/render.js";
import { injectStyles } from "./ui/styles.js";

const bridge = createBridge(window.evey);

bridge.onInit((init) => {
  const i18n = createI18n(init.locale);
  const store = createStore(initialState());
  const select = createSelectors(TABS);
  const clock = () => Date.now();
  const timers = {
    setTimeout: (fn, ms) => window.setTimeout(fn, ms),
    clearTimeout: (id) => window.clearTimeout(id),
  };
  const actions = createActions({ store, bridge, select, t: i18n.t, timers, clock });
  const render = createRenderer({ mount: document.body, i18n, actions, select, poster: createPosters(bridge.poster), resize: bridge.resize, clock });

  injectStyles(document);
  store.subscribe(render);
  render(store.get());
  actions.start();
});
