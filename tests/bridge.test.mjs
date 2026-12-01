// The bridge: paging through the media list, saying what a refusal of the
// host means, and cutting long lists into the batches it takes.
import { test } from "node:test";
import assert from "node:assert/strict";

import { createBridge } from "../src/bridge/bridge.js";
import { readWatchables } from "../src/bridge/watchables.js";
import { createFakeEvey, film, show, trashedFile } from "./helpers/fake-evey.mjs";

test("readWatchables walks every page of movies, then of series", async () => {
  const calls = [];
  const movies = Array.from({ length: 1203 }, (_, i) => film("m" + i, "M" + i, 2000));
  const list = async (opts) => {
    calls.push(opts);
    const pool = opts.type === "MEDIA_ITEM_TYPE_MOVIE" ? movies : [show("s1", "S", 2000)];
    const from = (opts.page - 1) * opts.pageSize;
    return { items: pool.slice(from, from + opts.pageSize), total: String(pool.length) };
  };
  const items = await readWatchables(list, "L1");
  assert.equal(items.length, 1204);
  assert.deepEqual(calls.map((c) => [c.type, c.page]), [
    ["MEDIA_ITEM_TYPE_MOVIE", 1], ["MEDIA_ITEM_TYPE_MOVIE", 2], ["MEDIA_ITEM_TYPE_MOVIE", 3], ["MEDIA_ITEM_TYPE_SERIES", 1],
  ]);
  assert.ok(calls.every((c) => c.libraryId === "L1" && c.pageSize === 500));
});

test("readWatchables stops on a server that ignores paging", async () => {
  let n = 0;
  const full = Array.from({ length: 500 }, (_, i) => film("x" + i, "X", 2000));
  const items = await readWatchables(async () => { n++; return { items: full, total: 999999 }; });
  assert.equal(n, 400, "bounded at 200 pages per type");
  assert.equal(items.length, 200000);
});

test("readWatchables survives an empty answer", async () => {
  assert.deepEqual(await readWatchables(async () => null), []);
});

test("the bridge passes calls through and unwraps a pref", async () => {
  const evey = createFakeEvey({ items: [film("a", "Dune", 2021), show("s", "Dark", 2017)], prefs: { dismissed: '["dup:a,b"]' } });
  const bridge = createBridge(evey);
  assert.deepEqual((await bridge.listWatchables()).map((i) => i.id), ["a", "s"]);
  assert.equal(await bridge.getPref("dismissed"), '["dup:a,b"]');
  assert.equal(await bridge.getPref("never-set"), "");
  bridge.navigate("/media/a");
  bridge.toast("info", "hello");
  bridge.resize(120);
  assert.deepEqual(evey.callsTo("navigate"), [["/media/a"]]);
  assert.deepEqual(evey.callsTo("toast"), [["info", "hello"]]);
  assert.deepEqual(evey.callsTo("resize"), [[120]]);
});

test("every refusal of the host leaves the bridge with a code, read from its message in one place", async () => {
  const say = (message) => createBridge({ media: { trash: async () => { throw new Error(message); } } }).trash(["a"]);
  const codeOf = (promise) => promise.then(() => "resolved", (err) => err.code);
  assert.equal(await codeOf(say("cancelled")), "cancelled");
  assert.equal(await codeOf(say("a confirmation was just refused: wait a moment before asking again")), "cooldown");
  assert.equal(await codeOf(say("a confirmation is already open")), "busy");
  assert.equal(await codeOf(say("method not permitted: media.trash")), "denied");
  assert.equal(await codeOf(say("the disk is on fire")), "failed");
  assert.equal(await codeOf(say("the user cancelled something else")), "failed", "only the exact word is a no");
  await assert.rejects(say("the disk is on fire"), /the disk is on fire/, "the host's words are kept");
});

test("a call that throws, rejects with a string, or does not exist comes back as a coded rejection", async () => {
  const thrower = createBridge({ media: { trash() { throw new Error("boom"); }, purge: () => Promise.reject("cancelled") } });
  await assert.rejects(thrower.trash(["a"]), (err) => err.code === "failed" && err.message === "boom");
  await assert.rejects(thrower.purge({ all: true }), (err) => err.code === "cancelled");
  const bare = createBridge(createFakeEvey({ without: ["media.gaps", "openExternal"] }));
  await assert.rejects(bare.gaps(), (err) => err.code === "denied", "a call the host does not have is one it does not offer");
  bare.openExternal("https://www.themoviedb.org/"); // absent: a no-op, not a crash
});

test("the trash list, a purge by paths or of everything, and a request pass through", async () => {
  const files = [trashedFile("a.mkv", { size: 5, companions: 1 }), trashedFile("b.mkv", { size: 7 })];
  const evey = createFakeEvey({ trash: files });
  const bridge = createBridge(evey);
  assert.deepEqual(await bridge.trashed(), { items: files, totalSize: 1012 });
  assert.deepEqual(await bridge.purge(["/library/.evey-trash/a.mkv"]), { purged: ["/library/.evey-trash/a.mkv"], freedBytes: 1005, failed: [] });
  assert.deepEqual((await bridge.purge({ all: true })).purged, ["/library/.evey-trash/b.mkv"]);
  assert.deepEqual(evey.callsTo("media.purge"), [[["/library/.evey-trash/a.mkv"]], [{ all: true }]]);
  const answer = await bridge.request([{ type: "movie", tmdbId: 679 }]);
  assert.deepEqual(answer.requested, [{ type: "movie", tmdbId: 679, requestId: "request-679" }]);
  assert.deepEqual(evey.callsTo("media.request"), [[[{ type: "movie", tmdbId: 679 }]]]);
});

// A host that only counts what it is asked, to see the batches.
function countingHost({ failAt, failWith = "boom" } = {}) {
  const sizes = { trash: [], restore: [], purge: [], request: [] };
  const answer = (name, key, wrap) => async (list) => {
    sizes[name].push(list.length);
    if (sizes[name].length === failAt) throw new Error(failWith);
    return { [key]: list.map(wrap), failed: [], freedBytes: list.length, automations: 1 };
  };
  const media = {
    trash: answer("trash", "trashed", (id) => ({ id })),
    restore: answer("restore", "restored", (trashedPath) => ({ trashedPath })),
    purge: answer("purge", "purged", (path) => path),
    request: answer("request", "requested", (item) => item),
  };
  return { evey: { media }, sizes };
}

const many = (n) => Array.from({ length: n }, (_, i) => "x" + i);

test("trash and restore go by 200, purge by 500 with the freed bytes added up, requests by 50", async () => {
  const { evey, sizes } = countingHost();
  const bridge = createBridge(evey);
  const moved = await bridge.trash(many(450));
  assert.deepEqual(sizes.trash, [200, 200, 50]);
  assert.deepEqual(moved.trashed.map((one) => one.id), many(450), "one answer, in order");
  assert.equal((await bridge.restore(many(201))).restored.length, 201);
  assert.deepEqual(sizes.restore, [200, 1]);
  const purged = await bridge.purge(many(1200));
  assert.deepEqual(sizes.purge, [500, 500, 200]);
  assert.equal(purged.freedBytes, 1200);
  const asked = await bridge.request(many(60).map((_, tmdbId) => ({ type: "movie", tmdbId })));
  assert.deepEqual(sizes.request, [50, 10]);
  assert.equal(asked.requested.length, 60);
  assert.deepEqual(await bridge.trash([]), {}, "an empty list asks nothing");
  assert.deepEqual(sizes.trash, [200, 200, 50]);
});

test("a refusal or a failure on the first batch rejects; later, what went through is kept", async () => {
  const refusedFirst = countingHost({ failAt: 1, failWith: "cancelled" });
  await assert.rejects(createBridge(refusedFirst.evey).trash(many(300)), (err) => err.code === "cancelled");

  const refusedLater = countingHost({ failAt: 2, failWith: "cancelled" });
  const partial = await createBridge(refusedLater.evey).trash(many(450));
  assert.equal(partial.trashed.length, 200, "the first batch went through");
  assert.deepEqual(partial.failed, [], "a no is not a failure");
  assert.deepEqual(refusedLater.sizes.trash, [200, 200], "nothing asked after the no");

  const brokeLater = countingHost({ failAt: 2 });
  const broken = await createBridge(brokeLater.evey).restore(many(201));
  assert.equal(broken.restored.length, 200);
  assert.deepEqual(broken.failed, [{ trashedPath: "x200", message: "boom" }], "what was left is said as failed");
});
