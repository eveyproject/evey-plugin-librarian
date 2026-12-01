// The store, the selectors and the actions, against a fake host: no DOM
// anywhere.
import { test } from "node:test";
import assert from "node:assert/strict";

import { createBridge } from "../src/bridge/bridge.js";
import { createI18n } from "../src/i18n/index.js";
import { createActions } from "../src/state/actions.js";
import { memo, perItem } from "../src/state/memo.js";
import { createSelectors } from "../src/state/selectors.js";
import { PAGE, initialState } from "../src/state/state.js";
import { createStore } from "../src/state/store.js";
import { TABS } from "../src/tabs/index.js";
import { copy, createFakeEvey, sampleLibrary } from "./helpers/fake-evey.mjs";

// Timers the test fires by hand.
function manualTimers() {
  const pending = new Map();
  let next = 1;
  return {
    setTimeout(fn, ms) { pending.set(next, { fn, ms }); return next++; },
    clearTimeout(id) { pending.delete(id); },
    delays: () => [...pending.values()].map((timer) => timer.ms).sort((a, b) => a - b),
    async fire(ms) {
      for (const [id, timer] of [...pending]) if (timer.ms === ms) { pending.delete(id); await timer.fn(); }
    },
  };
}

function setup(opts = sampleLibrary(), tweak = () => {}) {
  const evey = createFakeEvey(opts);
  tweak(evey);
  const bridge = createBridge(evey);
  const store = createStore(initialState());
  const select = createSelectors(TABS);
  const timers = manualTimers();
  const time = { now: 1000 };
  const actions = createActions({ store, bridge, select, t: createI18n("en").t, timers, clock: () => time.now });
  const rows = (tab) => select.rows(store.get(), tab);
  const row = (title, tab = "dups") => rows(tab).find((one) => one.title === title);
  const toasts = () => evey.callsTo("toast");
  const report = (tab = "dups") => store.get().reports[tab];
  return { evey, bridge, store, select, actions, timers, time, rows, row, toasts, report };
}

test("createStore merges patches, takes functions, and tells its listeners", () => {
  const store = createStore({ a: 1, b: 2 });
  const seen = [];
  const stop = store.subscribe((state) => seen.push(state));
  store.set({ a: 5 });
  store.set((state) => ({ b: state.a + 1 }));
  assert.deepEqual(store.get(), { a: 5, b: 6 });
  assert.deepEqual(seen, [{ a: 5, b: 2 }, { a: 5, b: 6 }]);
  stop();
  store.set({ a: 0 });
  assert.equal(seen.length, 2);
});

test("memo answers from its last call; perItem keeps what was made of an object while its signature stays", () => {
  let runs = 0;
  const sum = memo((a, b) => { runs++; return { total: a.n + b }; });
  const a = { n: 1 };
  assert.equal(sum(a, 2), sum(a, 2));
  assert.equal(runs, 1);
  sum({ n: 1 }, 2);
  assert.equal(runs, 2, "an equal object is not the same object");

  const made = perItem((item, mark) => ({ item, mark }), (item, mark) => String(mark));
  assert.equal(made(a, 1), made(a, 1));
  assert.notEqual(made(a, 1), made(a, 2));
  assert.notEqual(made(a, 1), made({ n: 1 }, 1));
});

test("start reads the findings set aside, then the libraries, the gaps and the trash", async () => {
  const { evey, store, select, actions, rows } = setup({ ...sampleLibrary(), prefs: { dismissed: '["dup:alien-a,alien-b"]' } });
  assert.equal(store.get().status, "loading");
  assert.deepEqual(rows("dups"), []);
  assert.equal(select.summary(store.get(), "sagas"), null, "unread: no figure yet");
  await actions.start();
  const state = store.get();
  assert.equal(state.status, "ready");
  assert.equal(state.items.length, 12);
  assert.deepEqual(state.dismissed, { "dup:alien-a,alien-b": true });
  assert.deepEqual(rows("dups").map((row) => row.title), ["Dune", "Heat", "Dark"]);
  assert.deepEqual(rows("sagas").map((row) => row.title), ["Alien Collection", "Dr. Mabuse Collection", "Rocky II"]);
  assert.deepEqual(rows("episodes").map((row) => row.title), ["Dark", "Home Videos"]);
  assert.deepEqual(rows("trash").map((row) => row.title), ["Charade (1963) - 1080p.mkv", "The General (1926) - 2160p.mkv", "The Kid (1921) - 720p.mkv"]);
  assert.deepEqual(select.summary(state, "dups"), { count: 3, total: 16e9, pathless: true });
  assert.deepEqual(select.summary(state, "sagas"), { count: 3, total: 5 });
  assert.deepEqual(select.summary(state, "episodes"), { count: 2, total: 5 });
  assert.equal(select.summary(state, "trash").total, 35e9 + 4000);
  assert.deepEqual(select.summary(state, "trash").libraries, [{ id: "films", name: "Films" }, { id: "films 4k", name: "Films 4K" }]);
  assert.deepEqual(select.offered(state).map((tab) => tab.id), ["dups", "sagas", "episodes", "trash"]);
  assert.equal(select.current(state).id, "dups", "the first tab until one is chosen");
  assert.deepEqual(evey.callsTo("media.list").map(([o]) => [o.type, o.page]), [["MEDIA_ITEM_TYPE_MOVIE", 1], ["MEDIA_ITEM_TYPE_SERIES", 1]]);
});

test("a first read that fails is said; a re-read that fails keeps what was read, with a discreet word", async () => {
  const first = setup(sampleLibrary(), (evey) => { evey.media.list = async () => { throw new Error("offline"); }; });
  await first.actions.start();
  assert.deepEqual([first.store.get().status, first.store.get().error], ["failed", "offline"]);

  const later = setup();
  await later.actions.start();
  later.evey.media.list = async () => { throw new Error("502"); };
  await later.actions.load();
  const state = later.store.get();
  assert.deepEqual([state.status, state.stale, state.items.length], ["ready", "502", 12], "the page stays, the failure is noted");
  later.evey.media.list = async () => ({ items: [], total: 0 });
  await later.actions.retry();
  assert.deepEqual([later.store.get().status, later.store.get().stale], ["ready", ""], "no skeleton over a loaded page, and the note goes");
});

test("an older, slower read never overwrites a newer one", async () => {
  const { store, bridge, actions } = setup({});
  const answers = [];
  bridge.listWatchables = () => new Promise((resolve) => answers.push(resolve));
  const first = actions.load();
  const second = actions.load();
  answers[1]([{ id: "new" }]);
  await second;
  answers[0]([{ id: "stale" }]);
  await first;
  assert.deepEqual(store.get().items.map((item) => item.id), ["new"]);

  const gaps = [];
  bridge.gaps = () => new Promise((resolve) => gaps.push(resolve));
  const old = actions.loadGaps();
  const fresh = actions.loadGaps();
  gaps[1]({ sagas: [], series: [{ seriesId: "new", title: "New" }] });
  gaps[0]({ sagas: [], series: [] });
  await Promise.all([old, fresh]);
  assert.equal(store.get().gaps.series.length, 1);
});

test("gaps and a trash list that Evey cannot give become an error the tabs can show", async () => {
  const { evey, store, select, actions } = setup({ ...sampleLibrary(), gaps: new Error("denied") });
  evey.media.trashed = async () => { throw new Error("the disk is away"); };
  await actions.start();
  assert.deepEqual(store.get().gaps, { error: "denied" });
  assert.deepEqual(store.get().trash, { error: "the disk is away" });
  assert.equal(select.ready(store.get(), "sagas"), false);
  assert.deepEqual(select.rows(store.get(), "episodes"), []);
  assert.equal(store.get().canListTrash, true, "a failure is not a refusal: the tab stays, with the reason");
});

test("a trash list that is not permitted takes the Trash tab away, silently", async () => {
  let asked = 0;
  const { store, select, actions, toasts } = setup(sampleLibrary(), (host) => {
    host.media.trashed = async () => { asked++; throw new Error("method not permitted: media.trashed"); };
  });
  actions.selectTab("trash");
  await actions.start();
  assert.deepEqual([store.get().canListTrash, store.get().canPurge], [false, false]);
  assert.deepEqual(select.offered(store.get()).map((tab) => tab.id), ["dups", "sagas", "episodes"]);
  assert.equal(select.current(store.get()).id, "dups", "the tab shown falls back to the first");
  assert.deepEqual(toasts(), []);
  await actions.loadTrash();
  assert.equal(asked, 1, "not asked again");
});

test("the rows are worked out once: a filter, a sort or a tick does not search the libraries again", async () => {
  const { store, select, actions, rows } = setup();
  await actions.start();
  const before = rows("dups");
  const shown = select.visible(store.get(), "dups");
  actions.setQuery("dune");
  actions.setSort("title");
  actions.toggleSelected(before[0].key);
  assert.equal(rows("dups"), before);
  assert.deepEqual(select.visible(store.get(), "dups").map((row) => row.title), ["Dune"]);
  actions.clearFilter();
  actions.setSort("recover");
  assert.deepEqual(select.visible(store.get(), "dups"), shown);
  actions.setAside(before[1].key);
  assert.notEqual(rows("dups"), before, "setting a group aside changes them");
  assert.equal(rows("dups")[0], before[0], "but the rows that stay are the same objects");
});

test("choosing a copy works its own group out again and no other", async () => {
  const { actions, rows, row } = setup();
  await actions.start();
  const before = rows("dups");
  actions.keepCopy(row("Dune").key, "dune-sd");
  const after = rows("dups");
  assert.notEqual(after[0], before[0]);
  assert.deepEqual(after.slice(1), before.slice(1));
  assert.ok(after.slice(1).every((one, i) => one === before[i + 1]), "the other rows are the very same objects");
});

test("filters are kept per tab, the selection is not: it goes when the tab changes", async () => {
  const { store, select, actions } = setup();
  await actions.start();
  actions.setQuery("dune");
  actions.toggleSelected("group:dune-4k");
  actions.toggleSelected("group:alien-a");
  actions.toggleSelected("group:alien-a");
  assert.deepEqual(store.get().selection, { "group:dune-4k": true });
  actions.selectTab("trash");
  assert.deepEqual(store.get().selection, {});
  actions.setQuery("kid");
  actions.setLibrary("films");
  assert.deepEqual(store.get().query, { dups: "dune", trash: "kid" });
  actions.toggleAllSelected();
  assert.deepEqual(Object.keys(store.get().selection), ["/library/.evey-trash/The Kid (1921) - 720p.mkv"], "select all takes what the filter shows");
  actions.clearFilter();
  assert.deepEqual([store.get().query, store.get().library], [{ dups: "dune", trash: "" }, ""]);
  assert.deepEqual(select.selection(store.get()), { shown: 3, picked: 1, total: 2e9 });
  actions.toggleAllSelected();
  assert.equal(select.selection(store.get()).picked, 3);
  actions.toggleAllSelected();
  assert.deepEqual(store.get().selection, {}, "all selected: select all lets them go");
});

test("a long list is drawn a screen at a time, while the selection covers every row the filter shows", async () => {
  const items = [];
  for (let i = 0; i < 130; i++) {
    const title = "Film " + String(i).padStart(3, "0");
    items.push(copy("best-" + i, title, 1930, "/library/films/" + title + " 1080p.mkv", 1080, 8e9), copy("spare-" + i, title, 1930, "/library/films/" + title + " 480p.mkv", 480, 1e9));
  }
  const { evey, store, select, actions, report } = setup({ items });
  await actions.start();
  assert.equal(store.get().shown, PAGE);
  actions.showMore();
  assert.equal(store.get().shown, 2 * PAGE);
  actions.setQuery("film 1");
  assert.equal(store.get().shown, PAGE, "a new filter starts from the top");
  actions.clearFilter();

  actions.toggleAllSelected();
  assert.deepEqual(select.selection(store.get()), { shown: 130, picked: 130, total: 130e9 }, "all 130, not the 30 drawn");
  const busy = [];
  store.subscribe((state) => busy.push(state.busy));
  await actions.trashPicked();
  const calls = evey.callsTo("media.trash");
  assert.equal(calls.length, 1, "130 ids fit in one call of 200");
  assert.deepEqual(calls[0][0].slice().sort(), Array.from({ length: 130 }, (_, i) => "spare-" + i).sort(), "the spares, never a best copy");
  assert.deepEqual(busy[0], { action: "trashPicked", key: "" }, "the button waits while Evey confirms");
  assert.equal(report().done.length, 130);
  assert.equal(report().freedBytes, 130e9, "what was announced is what was sent");
  assert.deepEqual(select.rows(store.get(), "dups"), []);
});

test("keeping the best of one group sends its spares, reports the move and reads the lists again", async () => {
  const { evey, store, select, actions, row, report } = setup();
  await actions.start();
  actions.toggleSelected("group:dune-4k");
  await actions.trashSpares(row("Dune").key);

  assert.deepEqual(evey.callsTo("media.trash"), [[["dune-hd", "dune-sd"]]]);
  assert.deepEqual([report().kind, report().id], ["trash", 1]);
  assert.deepEqual(report().done, [{ title: "Dune (2021)", count: 2, bytes: 16e9 }]);
  assert.deepEqual(report().undo, { type: "restore", paths: ["/library/.evey-trash/Dune.2021.1080p.BluRay.x264-GROUP.mkv", "/library/.evey-trash/dune 720p.mkv"] });
  assert.deepEqual(evey.callsTo("toast"), [], "the report says it, no toast on top");
  assert.deepEqual(store.get().selection, {}, "the selection goes with the action");
  assert.equal(row("Dune"), undefined, "one copy left is no duplicate");
  assert.equal(evey.callsTo("media.list").length, 4, "read again after the move");
  assert.equal(select.rows(store.get(), "trash").length, 5, "the trash was read again too");
  assert.equal(store.get().busy, null);
});

test("select a group, THEN choose the copy to keep: the bulk action sends the plan of the moment, never the kept copy", async () => {
  const GB = 1024 ** 3;
  const { evey, store, select, actions, row, report } = setup({
    items: [copy("a-best", "Heat", 1995, "/l/Heat.1080p.GRP.mkv", 1080, Math.round(4.24 * GB)), copy("a-other", "Heat", 1995, "/l/Heat.1080p.mkv", 1080, Math.round(4.21 * GB))],
  });
  await actions.start();
  actions.toggleSelected(row("Heat").key);
  actions.keepCopy(row("Heat").key, "a-other");
  assert.deepEqual([...row("Heat").plan.best], ["a-other"]);
  assert.equal(select.selection(store.get()).total, Math.round(4.24 * GB), "the bar follows the choice");
  await actions.trashPicked();
  assert.deepEqual(evey.callsTo("media.trash"), [[["a-best"]]], "the kept copy a-other stays");
  assert.equal(report().freedBytes, Math.round(4.24 * GB));
});

test("the administrator's choice of the copy to keep changes the plan, the size and what goes", async () => {
  const { evey, store, actions, row } = setup();
  await actions.start();
  assert.equal(row("Dune").bytes, 16e9);
  actions.keepCopy(row("Dune").key, "dune-sd");
  assert.deepEqual(store.get().keep, { "dune-sd": true });
  assert.deepEqual([[...row("Dune").plan.best], row("Dune").chosen, row("Dune").bytes], [["dune-sd"], true, 72e9]);
  assert.equal(row("Alien").bytes, 3e9, "the other groups do not move");

  actions.keepCopy(row("Dune").key, "dune-hd");
  assert.deepEqual(store.get().keep, { "dune-hd": true }, "one choice per group");
  await actions.trashSpares(row("Dune").key);
  assert.deepEqual(evey.callsTo("media.trash"), [[["dune-4k", "dune-sd"]]]);

  actions.keepCopy(row("Alien").key, "alien-b");
  actions.keepCopy(row("Alien").key, "alien-a");
  assert.deepEqual(store.get().keep, { "dune-hd": true }, "choosing the best copy again is no choice");
  actions.keepCopy(row("Alien").key, "dune-hd");
  actions.keepCopy("group:nowhere", "alien-b");
  actions.keepCopy(row("Heat").key, "heat-a");
  assert.deepEqual(store.get().keep, { "dune-hd": true }, "a copy of another group, an unknown group, a copy without a file: nothing");
});

test("one copy goes to the trash by its key; the kept copy, a pathless copy and a stranger never do", async () => {
  const { evey, actions, row, report } = setup();
  await actions.start();
  const key = row("Dune").key;
  await actions.trashCopy(key, "dune-4k");
  await actions.trashCopy(key, "alien-b");
  await actions.trashCopy(row("Heat").key, "heat-a");
  await actions.trashCopy("group:nowhere", "dune-hd");
  await actions.trashSpares(row("Heat").key);
  await actions.trashSpares(row("Dark").key);
  assert.deepEqual(evey.callsTo("media.trash"), [], "nothing of that may be sent");
  actions.keepCopy(key, "dune-hd");
  await actions.trashCopy(key, "dune-hd");
  assert.deepEqual(evey.callsTo("media.trash"), [], "the copy kept by choice is as safe as the best one");
  await actions.trashCopy(key, "dune-4k");
  assert.deepEqual(evey.callsTo("media.trash"), [[["dune-4k"]]]);
  assert.deepEqual(report().done, [{ title: "Dune (2021)", count: 1, bytes: 60e9 }]);
});

test("a move still copying to another disk is hidden, polled, and its undo waits", async () => {
  const { evey, store, actions, timers, row, report } = setup({ ...sampleLibrary(), pendingIds: ["dune-hd"] });
  await actions.start();
  await actions.trashSpares(row("Dune").key);

  assert.deepEqual(store.get().pending, { "dune-hd": 1000 });
  assert.ok(store.get().items.some((item) => item.id === "dune-hd"), "Evey still lists it");
  assert.equal(row("Dune"), undefined, "the findings leave it out");
  assert.deepEqual(report().done, [{ title: "Dune (2021)", count: 1, bytes: 4e9 }]);
  assert.deepEqual(report().pending, [{ id: "dune-hd", title: "Dune (2021) - Dune.2021.1080p.BluRay.x264-GROUP.mkv", count: 1, bytes: 12e9 }]);
  assert.deepEqual(timers.delays(), [10000]);

  // The copy ends: Evey drops the item, the next read settles it.
  evey.media.list = async () => ({ items: [], total: 0 });
  await timers.fire(10000);
  assert.deepEqual(store.get().pending, {});
  assert.deepEqual(timers.delays(), [], "nothing left to wait for");
  assert.equal(evey.callsTo("media.trashed").length, 3, "the trash is read again with the libraries");
});

test("a copy that never ends is not hidden and polled forever: it comes back, with a note", async () => {
  const { store, actions, timers, time, row } = setup({ ...sampleLibrary(), pendingIds: ["dune-hd"] });
  await actions.start();
  await actions.trashSpares(row("Dune").key);
  time.now += 10 * 60 * 1000;
  await timers.fire(10000);
  assert.deepEqual(Object.keys(store.get().pending), ["dune-hd"], "ten minutes: still waited for");
  assert.deepEqual(timers.delays(), [10000]);
  time.now += 21 * 60 * 1000;
  await timers.fire(10000);
  assert.deepEqual([store.get().pending, store.get().stalled], [{}, { "dune-hd": true }]);
  assert.deepEqual(timers.delays(), [], "the polling stops");
  assert.deepEqual(row("Dune").stalled, ["dune-hd"], "the group is back, the copy marked");
});

test("timers are owned by name: the re-reads after two restores never pile up", async () => {
  const { actions, timers, row } = setup();
  await actions.start();
  actions.selectTab("trash");
  await actions.restoreFile(row("The Kid (1921) - 720p.mkv", "trash").key);
  await actions.restoreFile(row("Charade (1963) - 1080p.mkv", "trash").key);
  assert.deepEqual(timers.delays(), [4000, 12000], "one of each, not two");
});

test("a refusal in Evey's confirmation changes nothing and says nothing", async () => {
  const { evey, store, actions, row, toasts } = setup();
  await actions.start();
  evey.nextTrash = new Error("cancelled");
  await actions.trashSpares(row("Dune").key);
  evey.nextPurge = new Error("cancelled");
  await actions.emptyTrash();
  evey.nextRequest = new Error("cancelled");
  await actions.requestSaga("saga:c-alien");
  assert.deepEqual(store.get().reports, {});
  assert.deepEqual(toasts(), []);
  assert.deepEqual([store.get().canTrash, store.get().canPurge, store.get().canRequest, store.get().busy], [true, true, true, null]);
  assert.equal(evey.bin().length, 3);
});

test("a cooldown and an open confirmation are said calmly, in the reader's words, never as a raw error", async () => {
  const { evey, store, actions, row, toasts } = setup();
  await actions.start();
  evey.nextTrash = new Error("a confirmation was just refused: wait a moment before asking again");
  await actions.trashSpares(row("Dune").key);
  evey.nextPurge = new Error("a confirmation is already open");
  await actions.emptyTrash();
  assert.deepEqual(toasts(), [
    ["info", "Evey just took a no for an answer: wait a moment before asking again."],
    ["info", "Evey is already asking you to confirm something: answer it first."],
  ]);
  assert.deepEqual([store.get().canTrash, store.get().canPurge], [true, true], "nothing is turned off: asking again later works");
});

test("a call that is not permitted turns its capability off, with one calm word and no second try", async () => {
  const { evey, store, actions, row, toasts } = setup();
  await actions.start();
  const denied = "Evey does not offer this here: it needs the plugin's permission, and the admin page in a web browser.";
  evey.nextTrash = new Error("method not permitted: media.trash");
  await actions.trashSpares(row("Dune").key);
  assert.equal(store.get().canTrash, false);
  await actions.trashSpares(row("Dune").key);
  assert.equal(evey.callsTo("media.trash").length, 1, "not asked again");

  evey.nextRequest = new Error("method not permitted: media.request");
  await actions.requestSaga("saga:c-alien");
  assert.equal(store.get().canRequest, false);
  await actions.requestSaga("saga:c-alien");
  assert.equal(evey.callsTo("media.request").length, 1);

  evey.nextPurge = new Error("method not permitted: media.purge");
  await actions.emptyTrash();
  assert.equal(store.get().canPurge, false);
  await actions.purgeFile(row("The Kid (1921) - 720p.mkv", "trash").key);
  assert.equal(evey.callsTo("media.purge").length, 1);
  assert.deepEqual(toasts(), [["info", denied], ["info", denied], ["info", denied]]);
  assert.deepEqual(store.get().reports, {});
});

test("files Evey could not move are reported with their reasons, and an unexpected error is said", async () => {
  const { evey, actions, row, report } = setup();
  await actions.start();
  evey.nextTrash = { trashed: [], failed: [{ id: "dune-hd", message: "disk full" }, { id: "dune-sd", message: "busy" }] };
  await actions.trashSpares(row("Dune").key);
  const first = report();
  assert.deepEqual(first.failed.map((line) => line.reason), ["disk full", "busy"]);
  assert.equal(first.undo, undefined);
  assert.equal(evey.callsTo("media.list").length, 2, "nothing moved, nothing to read again");

  evey.nextTrash = new Error("the server went away");
  await actions.trashSpares(row("Dune").key);
  assert.deepEqual(evey.callsTo("toast"), [["error", "the server went away"]]);
  assert.equal(report(), first, "the report on show stays");
});

test("a report belongs to the tab its action started on, and leaves another tab's selection alone", async () => {
  let release;
  const { store, actions, row, report } = setup(sampleLibrary(), (evey) => {
    const real = evey.media.trash;
    evey.media.trash = async (ids) => { await new Promise((resolve) => (release = resolve)); return real(ids); };
  });
  await actions.start();
  const moving = actions.trashSpares(row("Dune").key);
  actions.selectTab("sagas");
  actions.toggleSelected("saga:c-alien");
  while (!release) await new Promise((resolve) => setTimeout(resolve, 1));
  release();
  await moving;
  assert.equal(report("sagas"), undefined, "nothing on the tab shown");
  assert.equal(report("dups").kind, "trash");
  assert.deepEqual(store.get().selection, { "saga:c-alien": true }, "what was ticked there since is not the action's to clear");
  actions.setAside("saga:c-alien");
  assert.deepEqual([report("sagas").kind, report("dups").kind], ["ignore", "trash"], "each tab keeps its own report");
  actions.dismissReport("dups");
  assert.deepEqual(Object.keys(store.get().reports), ["sagas"]);
});

test("undo restores the moved paths, marks the report and reads the list again, twice more later", async () => {
  const { evey, store, actions, timers, row, report } = setup();
  await actions.start();
  await actions.trashSpares(row("Alien").key);

  const busy = [];
  const stop = store.subscribe((state) => busy.push(state.busy));
  await actions.undo("dups");
  stop();

  assert.deepEqual(busy[0], { action: "undo", key: "dups" }, "the button waits while Evey works");
  assert.deepEqual(evey.callsTo("media.restore"), [[["/library/.evey-trash/Alien 720p.mkv"]]]);
  assert.equal(report().undone, true);
  assert.ok(row("Alien"), "the copy is back, the group too");
  assert.deepEqual(timers.delays(), [4000, 12000]);

  await actions.undo("dups");
  assert.equal(evey.callsTo("media.restore").length, 1, "an undone report is not undone twice");
  actions.dismissReport("dups");
  await actions.undo("dups");
  assert.equal(evey.callsTo("media.restore").length, 1, "nothing on show, nothing to undo");
});

test("an undo that only partly worked says what came back and what did not, never that all is as before", async () => {
  const { evey, actions, row, report } = setup();
  await actions.start();
  await actions.trashSpares(row("Dune").key);
  evey.media.restore = async (paths) => ({ restored: [{ trashedPath: paths[0], restoredPath: "/library/dl/Dune.2021.1080p.BluRay.x264-GROUP.mkv" }], failed: paths.slice(1).map((trashedPath) => ({ trashedPath, message: "place taken" })) });
  await actions.undo("dups");
  assert.deepEqual([report().kind, report().undone, report().undo], ["restore", undefined, undefined]);
  assert.deepEqual(report().done, [{ title: "Dune.2021.1080p.BluRay.x264-GROUP.mkv" }]);
  assert.deepEqual(report().failed, [{ title: "dune 720p.mkv", reason: "place taken" }]);
  assert.deepEqual(evey.callsTo("toast"), []);

  await actions.trashSpares(row("Alien").key);
  evey.media.restore = async (paths) => ({ restored: [], failed: paths.map((trashedPath) => ({ trashedPath, message: "nothing there" })) });
  await actions.undo("dups");
  assert.deepEqual([report().done, report().failed.length, report().undone], [[], 1, undefined], "nothing came back: said so");
});

test("setting findings aside saves them and reports with a way back; several go at once", async () => {
  const { evey, store, actions, rows, row, report } = setup();
  await actions.start();
  actions.selectTab("sagas");
  actions.toggleSelected("hole:rocky");
  actions.toggleSelected("saga:c-alien");
  actions.setAsidePicked();
  await null;
  assert.deepEqual(rows("sagas").map((one) => one.title), ["Dr. Mabuse Collection"]);
  assert.deepEqual(evey.callsTo("prefs.set").at(-1), ["dismissed", '["saga:c-alien","hole:rocky"]']);
  assert.deepEqual([report("sagas").kind, report("sagas").done.map((line) => line.title)], ["ignore", ["Alien Collection", "Rocky II"]]);
  assert.deepEqual(store.get().selection, {});

  await actions.undo("sagas");
  assert.equal(rows("sagas").length, 3);
  assert.equal(report("sagas").undone, true);
  assert.deepEqual(evey.callsTo("prefs.set").at(-1), ["dismissed", "[]"]);
  assert.deepEqual(evey.callsTo("media.restore"), [], "no file moved, none to restore");

  actions.selectTab("dups");
  actions.setAside(row("Alien").key);
  assert.equal(row("Alien"), undefined);
  assert.equal(report("dups").kind, "notDup");
  await actions.restoreDismissed(["dup:alien-a,alien-b"]);
  assert.ok(row("Alien"));
  assert.deepEqual(store.get().dismissed, {});
  actions.setAside("group:nowhere");
  assert.deepEqual(store.get().dismissed, {}, "an unknown key sets nothing aside");
});

test("a failed read of the prefs never lets a save erase what is stored", async () => {
  const { evey, store, actions, row } = setup({ ...sampleLibrary(), prefs: { dismissed: '["series:numbered"]' } }, (host) => {
    const real = host.prefs.get;
    let failures = 2;
    host.prefs.get = async (key) => { if (failures-- > 0) throw new Error("prefs are away"); return real(key); };
  });
  await actions.start();
  assert.deepEqual(store.get().dismissed, {}, "nothing could be read");
  actions.setAside(row("Alien").key);
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.deepEqual(evey.callsTo("prefs.set"), [], "still unreadable: nothing is saved over it");
  assert.equal(row("Alien"), undefined, "set aside for this visit all the same");

  actions.setAside(row("Heat").key);
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.deepEqual(JSON.parse(evey.callsTo("prefs.set").at(-1)[1]).sort(), ["dup:alien-a,alien-b", "dup:heat-a,heat-b", "series:numbered"], "read at last: the change is made on top of what was stored");
  assert.equal(store.get().dismissed["series:numbered"], true);
});

test("emptying the trash asks Evey for everything, reports what was freed and reads the trash again", async () => {
  const { evey, actions, rows, report } = setup();
  await actions.start();
  actions.selectTab("trash");
  await actions.emptyTrash();
  assert.deepEqual(evey.callsTo("media.purge"), [[{ all: true }]]);
  assert.deepEqual([report("trash").kind, report("trash").freedBytes, report("trash").undo], ["purge", 35e9 + 4000, undefined]);
  assert.deepEqual(report("trash").done.map((line) => line.title), ["Charade (1963) - 1080p.mkv", "The General (1926) - 2160p.mkv", "The Kid (1921) - 720p.mkv"]);
  assert.deepEqual(rows("trash"), []);
  assert.equal(evey.callsTo("media.list").length, 2, "the libraries did not change");
  await actions.undo("trash");
  assert.deepEqual(evey.callsTo("media.restore"), [], "a deletion has no way back");
});

test("deleting the selection sends the paths of what is selected and shown, and failures keep Evey's words", async () => {
  const { evey, store, actions, rows, report } = setup();
  await actions.start();
  actions.selectTab("trash");
  const [charade, general, kid] = rows("trash");
  actions.toggleSelected(charade.key);
  actions.toggleSelected(kid.key);
  actions.toggleSelected(general.key);
  actions.setLibrary("films");
  await actions.purgePicked();
  assert.deepEqual(evey.callsTo("media.purge"), [[[charade.key, kid.key]]], "The General is ticked but filtered out: it stays");
  assert.deepEqual(rows("trash").map((row) => row.key), [general.key]);
  assert.equal(report("trash").freedBytes, 11e9 + 3000);
  assert.deepEqual(store.get().selection, {});

  evey.nextPurge = { purged: [], freedBytes: 0, failed: [{ trashedPath: general.key, message: "permission denied" }] };
  await actions.purgeFile(general.key);
  assert.deepEqual(report("trash").failed, [{ title: "The General (1926) - 2160p.mkv", reason: "permission denied" }]);
  await actions.purgePicked();
  await actions.purgeFile("/nowhere.mkv");
  assert.equal(evey.callsTo("media.purge").length, 2, "nothing to delete, nothing asked");
});

test("a bulk restore is reviewed first, then sends the selection of the moment and reads the libraries again", async () => {
  const { evey, store, actions, timers, rows, report } = setup();
  await actions.start();
  actions.selectTab("trash");
  const [charade, general, kid] = rows("trash");
  for (const row of [charade, general, kid]) actions.toggleSelected(row.key);
  actions.reviewRestore();
  assert.equal(store.get().review, "restore");
  actions.toggleSelected(general.key); // left out in the review
  assert.equal(store.get().review, "restore", "a file left out, the review goes on");

  await actions.restorePicked();
  assert.deepEqual(evey.callsTo("media.restore"), [[[charade.key, kid.key]]]);
  assert.deepEqual([report("trash").kind, report("trash").done.map((line) => line.title), report("trash").undo], ["restore", ["Charade (1963) - 1080p.mkv", "The Kid (1921) - 720p.mkv"], undefined]);
  assert.deepEqual([store.get().review, store.get().selection], [null, {}]);
  assert.equal(rows("trash").length, 1);
  assert.equal(evey.callsTo("media.list").length, 4, "the libraries are read again");
  assert.deepEqual(timers.delays(), [4000, 12000], "and again once Evey has scanned");
});

test("the review closes when its last file is left out, when it is backed out of, and with the tab", async () => {
  const { store, actions } = setup();
  await actions.start();
  actions.selectTab("trash");
  actions.toggleSelected("a");
  actions.reviewRestore();
  actions.toggleSelected("a");
  assert.equal(store.get().review, null);
  actions.toggleSelected("a");
  actions.reviewRestore();
  actions.closeReview();
  assert.deepEqual([store.get().review, store.get().selection], [null, { a: true }], "back keeps the selection");
  actions.reviewRestore();
  actions.selectTab("dups");
  assert.equal(store.get().review, null);
});

test("requesting one film says so in a toast, and it is not offered again", async () => {
  const { evey, actions, row, report } = setup();
  await actions.start();
  actions.selectTab("sagas");
  await actions.requestFilm("saga:c-alien", 679);
  assert.deepEqual(evey.callsTo("media.request"), [[[{ type: "movie", tmdbId: 679 }]]]);
  assert.deepEqual(evey.callsTo("toast"), [["success", "1 film requested"]]);
  assert.equal(report("sagas"), undefined, "a panel for one click would be noise");
  assert.equal(evey.callsTo("media.gaps").length, 2);
  assert.deepEqual(row("Alien Collection", "sagas").requestable, []);
  await actions.requestFilm("saga:c-alien", 679);
  await actions.requestFilm("saga:c-alien", 12345);
  await actions.requestSaga("saga:nowhere");
  assert.equal(evey.callsTo("media.request").length, 1, "nothing that can be asked for, nothing asked");
});

test("a bulk request asks for what can be asked, reports requested, left out and refused, and what Evey left out is not offered again", async () => {
  const { evey, store, actions, row, report } = setup();
  await actions.start();
  actions.selectTab("sagas");
  actions.toggleAllSelected();
  evey.nextRequest = {
    requested: [{ type: "movie", tmdbId: 679, requestId: "r1" }],
    skipped: [{ type: "movie", tmdbId: 5741, reason: "in_library" }],
    failed: [],
    automations: 0,
  };
  await actions.requestPicked();
  assert.deepEqual(evey.callsTo("media.request"), [[[{ type: "movie", tmdbId: 679 }, { type: "movie", tmdbId: 5741 }]]], "the requested film and the one without an id stay out");
  assert.deepEqual([report("sagas").kind, report("sagas").automations], ["request", 0]);
  assert.deepEqual(report("sagas").done, [{ title: "Aliens" }]);
  assert.deepEqual(report("sagas").skipped, [{ title: "The Thousand Eyes of Dr. Mabuse", skip: "in_library" }]);
  assert.deepEqual(store.get().settled, { 679: true, 5741: true });
  // The gaps read again still say "none" for the film Evey left out: it is not offered again all the same.
  assert.deepEqual(row("Dr. Mabuse Collection", "sagas").requestable, []);
  assert.deepEqual(row("Alien Collection", "sagas").requestable, []);

  const again = setup();
  await again.actions.start();
  again.evey.nextRequest = { requested: [], skipped: [], failed: [{ type: "movie", tmdbId: 679, message: "TMDB is unreachable" }], automations: 1 };
  await again.actions.requestFilm("saga:c-alien", 679);
  assert.deepEqual(again.report("dups").failed, [{ title: "Aliens", reason: "TMDB is unreachable" }], "one film that did not go through gets a report, not a toast");
  assert.equal(again.row("Alien Collection", "sagas").requestable.length, 1, "a failure can be tried again");
});

test("one host action at a time: a second one while Evey confirms does nothing", async () => {
  const { evey, actions, row } = setup();
  await actions.start();
  const first = actions.trashSpares(row("Dune").key);
  const second = actions.trashSpares(row("Alien").key);
  await Promise.all([first, second]);
  assert.deepEqual(evey.callsTo("media.trash"), [[["dune-hd", "dune-sd"]]]);
});

test("selectTab, openItem and openExternal", async () => {
  const { evey, store, select, actions } = setup();
  actions.selectTab("episodes");
  assert.equal(select.current(store.get()).id, "episodes");
  actions.selectTab("nowhere");
  assert.equal(select.current(store.get()).id, "dups");
  actions.openItem("dune-4k");
  actions.openExternal("https://www.themoviedb.org/movie/438631");
  assert.deepEqual(evey.callsTo("navigate"), [["/media/dune-4k"]]);
  assert.deepEqual(evey.callsTo("openExternal"), [["https://www.themoviedb.org/movie/438631"]]);
});

test("mergeSeries empties the other entries into the chosen one, reports what stayed, and a no changes nothing", async () => {
  const { evey, store, actions, row, report, toasts } = setup();
  await actions.start();
  const key = row("Dark").key;

  await actions.mergeSeries(key, "dune-uhd");
  await actions.mergeSeries("group:nope", "dark-a");
  assert.equal(evey.callsTo("media.mergeSeries").length, 0, "only an entry of the group receives");

  evey.nextMerge = new Error("cancelled");
  await actions.mergeSeries(key, "dark-b");
  assert.equal(report(), undefined, "a no says nothing");
  assert.deepEqual(toasts(), []);
  assert.equal(store.get().busy, null);

  evey.nextMerge = {
    moved: [{ episodeId: "e1", season: 1, episode: 1, fromPath: "/library/series/Dark/S01/Dark S01E01.mkv", toPath: "/library/series/Dark (2017)/S01/Dark S01E01.mkv" }],
    skipped: [{ episodeId: "e2", season: 1, episode: 2, fromPath: "/library/series/Dark/S01/Dark S01E02.mkv", state: "conflict_episode" }],
    failed: [{ episodeId: "e3", fromPath: "/library/series/Dark/S01/Dark S01E03.mkv", message: "disk full" }],
    sourceRemoved: false,
  };
  await actions.mergeSeries(key, "dark-b");
  assert.deepEqual(evey.callsTo("media.mergeSeries").at(-1), [{ from: "dark-a", into: "dark-b" }]);
  const said = report();
  assert.equal(said.kind, "merge");
  assert.deepEqual(said.done, [{ title: "S01E01 - Dark S01E01.mkv" }]);
  assert.deepEqual(said.skipped, [{ title: "S01E02 - Dark S01E02.mkv", skip: "conflict_episode", episodeId: "e2", path: "/library/series/Dark/S01/Dark S01E02.mkv" }]);
  assert.deepEqual(said.failed, [{ title: "Dark S01E03.mkv", reason: "disk full" }]);
  assert.equal(said.emptied, false);
  assert.equal(said.undo, undefined, "Evey has no way back for a merge");

  evey.nextMerge = new Error("media.mergeSeries refused: different_series");
  await actions.mergeSeries(key, "dark-b");
  assert.deepEqual(toasts(), [], "Evey said why in its own window");
  assert.equal(store.get().canMerge, true);

  evey.nextMerge = new Error("method not permitted: media.mergeSeries");
  await actions.mergeSeries(key, "dark-b");
  assert.equal(store.get().canMerge, false);
  await actions.mergeSeries(key, "dark-b");
  assert.equal(evey.callsTo("media.mergeSeries").length, 4, "not asked again");
});

test("an episode a merge left behind as a duplicate can go to the trash, and a started scan is said", async () => {
  const { evey, actions, row, report, timers } = setup();
  await actions.start();
  const key = row("Dark").key;
  const from = "/library/series/Dark/S01/Dark S01E02.mkv";
  evey.nextMerge = {
    moved: [],
    skipped: [
      { episodeId: "e2", season: 1, episode: 2, fromPath: from, state: "conflict_episode" },
      { episodeId: "e9", season: 1, episode: 9, fromPath: "/library/series/Dark/S01/Dark S01E09.mkv", state: "missing_file" },
    ],
    failed: [],
    sourceRemoved: false,
    rescan: true,
  };
  await actions.mergeSeries(key, "dark-b");
  assert.equal(report().rescan, true);
  assert.deepEqual(report().skipped.map((one) => [one.skip, one.episodeId, one.path]), [["conflict_episode", "e2", from], ["missing_file", "e9", "/library/series/Dark/S01/Dark S01E09.mkv"]]);
  const reads = evey.callsTo("media.list").length;
  await timers.fire(4000);
  assert.ok(evey.callsTo("media.list").length > reads, "the libraries are read again once Evey has scanned");

  await actions.trashEpisode("dups", "e9");
  await actions.trashEpisode("dups", "nope");
  await actions.trashEpisode("sagas", "e2");
  assert.equal(evey.callsTo("media.trash").length, 0, "only a duplicate episode of that report goes");

  evey.nextTrash = { trashed: [{ id: "e2", trashedPath: "/library/.evey-trash/Dark S01E02.mkv" }], failed: [] };
  await actions.trashEpisode("dups", "e2");
  assert.deepEqual(evey.callsTo("media.trash"), [[["e2"]]]);
  assert.deepEqual(evey.callsTo("media.trash.why"), [[{ reason: "duplicate_episode" }]], "Evey is told why, with no kept copy the page could name");
  assert.equal(report().kind, "trash");
  assert.deepEqual(report().done.map((one) => one.title), ["S01E02 - Dark S01E02.mkv"]);
  assert.deepEqual(report().undo, { type: "restore", paths: ["/library/.evey-trash/Dark S01E02.mkv"] });
});

test("a move to the trash tells Evey why, with the copy kept instead of each spare", async () => {
  const { evey, actions, row } = setup();
  await actions.start();
  await actions.trashSpares(row("Dune").key);
  assert.deepEqual(evey.callsTo("media.trash.why"), [[{ reason: "duplicate", kept: { "dune-hd": "dune-4k", "dune-sd": "dune-4k" } }]]);
});

test("a batch of a large move says why with the kept copies of its own items only", async () => {
  const sent = [];
  const bridge = createBridge({ media: { trash: async (ids, why) => (sent.push([ids.length, why]), { trashed: [], failed: [] }) } });
  const ids = Array.from({ length: 201 }, (_, i) => "id" + i);
  await bridge.trash(ids, { reason: "duplicate", kept: { id0: "k0", id200: "k200" } });
  assert.deepEqual(sent, [[200, { reason: "duplicate", kept: { id0: "k0" } }], [1, { reason: "duplicate", kept: { id200: "k200" } }]]);
  sent.length = 0;
  await bridge.trash(["a"]);
  assert.deepEqual(sent, [[1, undefined]], "nothing to say, nothing sent");
});

test("a poster is asked by what it is of", async () => {
  const { evey } = setup();
  const bridge = createBridge(evey);
  assert.equal(await bridge.poster("dune-4k"), "data:image/png;base64,AAAA");
  assert.equal(await bridge.poster("trash:/library/.evey-trash/a.mkv"), "data:image/png;base64,BBBB");
  assert.equal(await bridge.poster("catalog:https://image.tmdb.org/t/p/w342/x.jpg"), "data:image/png;base64,CCCC");
  assert.deepEqual([evey.callsTo("media.poster"), evey.callsTo("media.trashedPoster"), evey.callsTo("media.catalogPoster")], [[["dune-4k"]], [["/library/.evey-trash/a.mkv"]], [["https://image.tmdb.org/t/p/w342/x.jpg"]]]);
});
