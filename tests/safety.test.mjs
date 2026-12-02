// What may never happen, whatever was clicked before and in whatever order:
// a kept copy sent to the trash, a whole group, a row out of sight or not
// ticked, a copy without a file, a series; or a total announced that is not
// the total sent. Random libraries, random gestures, every destructive
// action.
import { test } from "node:test";
import assert from "node:assert/strict";

import { createBridge } from "../src/bridge/bridge.js";
import { bestOf } from "../src/domain/quality.js";
import { createI18n } from "../src/i18n/index.js";
import { createActions } from "../src/state/actions.js";
import { createSelectors } from "../src/state/selectors.js";
import { initialState } from "../src/state/state.js";
import { createStore } from "../src/state/store.js";
import { TABS } from "../src/tabs/index.js";
import { copy, createFakeEvey, film } from "./helpers/fake-evey.mjs";
import { mount } from "./helpers/page.mjs";

const GB = 1024 ** 3;

// A small generator with a seed: a failure names the seed that gives it again.
function random(seed) {
  const next = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  return { next, below: (n) => Math.floor(next() * n), pick: (list) => list[Math.floor(next() * list.length)], chance: (p) => next() < p };
}

// Groups of two to four copies: films with files, some copies without a
// path, some groups of series. The file names share their words, so every
// group is one work.
function library(r) {
  const items = [];
  const groupOf = {};
  const size = {};
  const groups = 6 + r.below(10);
  for (let g = 0; g < groups; g++) {
    const title = (r.chance(0.5) ? "Alpha " : "Beta ") + "Film" + g;
    const series = r.chance(0.15);
    const copies = 2 + r.below(3);
    for (let c = 0; c < copies; c++) {
      const id = "g" + g + "c" + c;
      groupOf[id] = g;
      if (series) items.push({ id, title, year: 2000, type: "MEDIA_ITEM_TYPE_SERIES" });
      else if (r.chance(0.1)) items.push(film(id, title, 2000));
      else {
        size[id] = Math.round((1 + r.next() * 40) * GB);
        items.push(copy(id, title, 2000, "/l/" + title + " " + "x".repeat(c) + ".mkv", r.pick([720, 1080, 2160]), size[id]));
      }
    }
  }
  return { items, groupOf, size };
}

const membersOf = (lib, group) => lib.items.filter((item) => lib.groupOf[item.id] === group);

// The copy of a group that must survive, worked out from the raw state and
// the ranking alone: the one chosen by hand, else the best of those with a file.
function keptOf(lib, group, keep) {
  const files = membersOf(lib, group).filter((item) => item.filePath);
  if (files.length < 2) return null;
  return (files.find((item) => keep[item.id]) || bestOf(files)).id;
}

function assertSafe(lib, sent, { keep, allowedGroups, label }) {
  const byGroup = {};
  for (const id of sent) {
    const item = lib.items.find((one) => one.id === id);
    assert.ok(item && item.filePath, `${label}: sent ${id}, which has no file`);
    assert.ok(allowedGroups.has(lib.groupOf[id]), `${label}: sent ${id}, of a group that is hidden or not ticked`);
    assert.notEqual(id, keptOf(lib, lib.groupOf[id], keep), `${label}: sent the kept copy ${id}`);
    (byGroup[lib.groupOf[id]] ||= []).push(id);
  }
  for (const [group, ids] of Object.entries(byGroup)) {
    assert.ok(ids.length < membersOf(lib, Number(group)).length, `${label}: sent the whole group ${group}`);
  }
  assert.equal(new Set(sent).size, sent.length, `${label}: an id sent twice`);
}

test("store: after any sequence of tick, keep-this, filter, sort and reload, no destructive action sends what it must not", async () => {
  for (let seed = 1; seed <= 60; seed++) {
    const r = random(seed);
    const lib = library(r);
    const evey = createFakeEvey({ items: lib.items });
    const sent = [];
    evey.media.trash = async (ids) => { sent.push(ids); throw new Error("cancelled"); };
    const store = createStore(initialState());
    const select = createSelectors(TABS);
    const actions = createActions({ store, bridge: createBridge(evey), select, t: createI18n("en").t, timers: { setTimeout: () => 0, clearTimeout() {} }, clock: () => 0 });
    await actions.start();

    for (let step = 0; step < 25; step++) {
      const rows = select.rows(store.get(), "dups");
      if (rows.length === 0) break;
      const row = r.pick(rows);
      const gesture = r.below(6);
      if (gesture === 0) actions.toggleSelected(row.key);
      else if (gesture === 1) actions.keepCopy(row.key, r.pick(row.group.entries).id);
      else if (gesture === 2) actions.setQuery(r.pick(["alpha", "beta", "film1", ""]));
      else if (gesture === 3) actions.setSort(r.pick(["recover", "copies", "title"]));
      else if (gesture === 4) await actions.load();
      else actions.toggleAllSelected();
    }

    const state = store.get();
    const label = (what) => `seed ${seed}, ${what}`;
    const groupsOf = (rows) => new Set(rows.map((row) => lib.groupOf[row.group.entries[0].id]));
    const bytesOf = (ids) => ids.reduce((total, id) => total + lib.size[id], 0);
    const visible = select.visible(state, "dups");
    const ticked = visible.filter((row) => state.selection[row.key]);

    // The bulk action: only rows ticked and shown, and what the bar announced.
    const announced = select.selection(state);
    await actions.trashPicked();
    const bulk = sent.pop() || [];
    assertSafe(lib, bulk, { keep: state.keep, allowedGroups: groupsOf(ticked), label: label("keep the best of each") });
    if (ticked.length) assert.equal(bytesOf(bulk), announced.total, label("the bar announced what was sent"));
    else assert.deepEqual(bulk, [], label("nothing ticked, nothing sent"));

    // Every group's own button, and every copy's.
    for (const row of select.rows(state, "dups")) {
      await actions.trashSpares(row.key);
      const spares = sent.pop() || [];
      assertSafe(lib, spares, { keep: state.keep, allowedGroups: groupsOf([row]), label: label("keep the best of " + row.title) });
      assert.equal(bytesOf(spares), row.bytes, label("the card announced what was sent"));
      for (const entry of row.group.entries) {
        await actions.trashCopy(row.key, entry.id);
        const one = sent.pop() || [];
        assertSafe(lib, one, { keep: state.keep, allowedGroups: groupsOf([row]), label: label("trash " + entry.id) });
        assert.ok(one.length <= 1 && (one.length === 0 || one[0] === entry.id), label("one copy, the one clicked"));
      }
    }
    assert.deepEqual(sent, []);
  }
});

for (const order of ["keep-then-select", "select-then-keep"]) {
  test(`page: random groups, ${order}, a filter: the bulk action sends what the page shows as ticked and not kept, and the bar's total`, async () => {
    for (let seed = 1; seed <= 8; seed++) {
      const r = random(seed);
      const lib = library(r);
      const page = await mount({ items: lib.items });
      const keepSome = async () => {
        for (let i = 0; i < 4; i++) {
          const buttons = page.all(".copy .btn").filter((button) => button.textContent.includes("Keep this one"));
          if (buttons.length) await page.tick(r.pick(buttons));
        }
      };
      const selectSome = async () => {
        for (const box of page.all(".card .ck")) if (r.chance(0.6)) await page.tick(box);
      };
      if (order === "keep-then-select") { await keepSome(); await selectSome(); } else { await selectSome(); await keepSome(); }
      await page.type(r.chance(0.5) ? "alpha" : "");

      // What the page shows now is the only oracle.
      const idOf = Object.fromEntries(lib.items.filter((item) => item.filePath).map((item) => [item.filePath, item.id]));
      const shown = page.all(".card").map((card) => ({
        picked: card.querySelector(".ck").checked,
        kept: [...card.querySelectorAll(".copy.best .path")].map((path) => idOf[path.title]),
        files: [...card.querySelectorAll(".copy .path")].map((path) => idOf[path.title]).filter(Boolean),
      }));
      const bar = page.doc.querySelector(".selbar .sum").textContent;
      const button = page.byText(".selbar .btn", "Keep the best of each");
      if (!button) continue;
      await page.tick(button);
      const sent = (page.calls("media.trash")[0] || [[]])[0];

      const kept = new Set(shown.flatMap((card) => card.kept));
      const allowed = new Set(shown.filter((card) => card.picked).flatMap((card) => card.files));
      for (const id of sent) {
        assert.ok(!kept.has(id), `seed ${seed}: sent ${id}, shown as kept`);
        assert.ok(allowed.has(id), `seed ${seed}: sent ${id}, of a card hidden or not ticked, or a copy without a file`);
      }
      const bytes = sent.reduce((total, id) => total + lib.size[id], 0);
      assert.equal(bar, (bytes / GB).toFixed(1) + " GB to recover", `seed ${seed}: the bar's total is not what was sent`);
      page.dom.window.close();
    }
  });
}
