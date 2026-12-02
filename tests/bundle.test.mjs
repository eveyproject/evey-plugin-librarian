// The built bundle, as the host loads it: one script in a frame that has
// window.evey and nothing else. Also the proof that a build is a pure
// function of the sources.
import { test } from "node:test";
import assert from "node:assert/strict";

import { bundle } from "../scripts/build.mjs";
import { copy, sampleLibrary } from "./helpers/fake-evey.mjs";
import { built, mount, root, until } from "./helpers/page.mjs";

const GB = 1024 ** 3;

test("dist/admin.js is what the sources build, byte for byte, twice over", async () => {
  const first = await bundle({ write: false });
  const second = await bundle({ write: false });
  assert.equal(first, second, "two builds of the same sources differ");
  assert.equal(built(), first, "dist/admin.js is stale: run npm run build");
});

test("the bundle is one self-contained script that names no machine", () => {
  const script = built();
  assert.ok(!script.includes(root), "an absolute path leaked into the bundle");
  assert.ok(!/\bimport\s*[({"']|\brequire\(|\bexport\s/.test(script), "the frame loads one script, without a module loader");
  assert.match(script, /^\/\/ Librarian[^\n]*\n"use strict";\n\(\(\) => \{/);
  const dashes = new RegExp("[" + String.fromCharCode(0x2013, 0x2014) + "]");
  assert.ok(!dashes.test(script), "single hyphens only");
});

test("the page mounts: four tabs with their counts, the duplicates first", async () => {
  const page = await mount(sampleLibrary());
  const tabs = page.all("button.tab");
  assert.equal(page.doc.querySelector(".tabs").getAttribute("role"), "tablist");
  assert.deepEqual(tabs.map((tab) => tab.querySelector(".tl").textContent), ["Duplicates", "Incomplete sagas", "Missing episodes", "Trash"]);
  assert.deepEqual(tabs.map((tab) => tab.querySelector(".tn").textContent), ["4", "3", "2", "3"]);
  assert.deepEqual(tabs.map((tab) => tab.querySelector(".ts").textContent), ["17.7 GB to recover", "5 films missing", "5 episodes missing", "32.6 GB"]);
  assert.deepEqual(tabs.map((tab) => tab.getAttribute("aria-selected")), ["true", "false", "false", "false"]);
  assert.deepEqual(tabs.map((tab) => tab.tabIndex), [0, -1, -1, -1], "one stop in the tab order");
  assert.equal(page.doc.querySelector("[role=tabpanel]").getAttribute("aria-labelledby"), tabs[0].id);

  assert.equal(page.doc.querySelector(".intro").textContent, "12 films and series scanned. Copies of one film are grouped, the best copy of each is marked. A series listed twice is a series kept in several folders.");
  assert.deepEqual(page.titles(), ["Dune", "Alien", "Dark", "Heat"], "most space to recover first");
  const dune = page.doc.querySelector(".card");
  assert.equal(dune.getAttribute("aria-label"), "Dune");
  assert.deepEqual([...dune.querySelectorAll(".copy .res")].map((el) => el.textContent), ["4K", "1080p", "720p"]);
  assert.equal(dune.querySelector(".copy.best .cline").textContent, "HEVC HDR10 10-bit ·25.0 Mb/s ·EAC3 5.1Best copy");
  assert.deepEqual([...dune.querySelector(".copy.best .path").children].map((el) => el.textContent), ["/library/films", "/Dune (2021) - 2160p.mkv"], "the name keeps its separator");
  assert.equal(dune.querySelectorAll(".copy .btn.dghost").length, 2, "Trash on each spare, never on the kept copy");
  assert.ok(page.all(".card .btn").every((btn) => btn.querySelector("svg.ic") && btn.querySelector(".lbl").textContent), "every button has an icon and a verb");
  assert.ok(page.byText(".foot", "Paths and quality show only to an administrator"), "Heat came without its paths");
  assert.ok(page.doc.head.querySelector("style").textContent.includes("--lb-surface:var(--surface,#151d2e)"), "tokens on the host variables, with fallbacks");
  assert.ok(page.calls("resize").length > 0, "the host is told the page's height");
});

test("a series listed twice says why, and tells its entries apart by folder, episodes and size", async () => {
  const page = await mount(sampleLibrary());
  const dark = page.all(".card").find((card) => card.getAttribute("aria-label") === "Dark");
  assert.ok(dark.querySelector(".meta").textContent.startsWith("2 entries for the same series"));
  assert.deepEqual(
    [...dark.querySelectorAll(".copy")].map((el) => [el.querySelector(".cline").textContent, el.querySelector(".path").textContent, el.querySelector(".size").textContent]),
    [
      ["2 seasons · 14 episodes", "/library/series/Dark (2017)", "20.0 GB"],
      ["1 season · 2 episodes", "/library/series/Dark", "3.0 GB"],
    ],
    "the fuller entry first",
  );
  assert.deepEqual([...dark.querySelectorAll(".copy .btn")].map((el) => el.textContent), ["Open", "Merge here", "Open", "Merge here"], "an entry is opened or merged into, never trashed");
  assert.match(dark.querySelector(".gnote").textContent, /Choose the folder to keep.*Evey shows you the list before anything is touched/);
  assert.ok(dark.querySelector(".copy .btn.strong").textContent === "Merge here", "the fuller entry is the main choice");

  await page.click(".card[aria-label=Dark] .btn.ghost", "Merge here");
  assert.deepEqual(page.calls("media.mergeSeries"), [[{ from: "dark-b", into: "dark-a" }]], "the entry clicked receives, the other is emptied");
  assert.equal(page.report().querySelector("h2").textContent, "14 episodes brought into the chosen folder");
  assert.match(page.report().querySelector(".rfoot").textContent, /The emptied entry left the library\. Watch history follows the episodes\./);
  assert.ok(!page.titles().includes("Dark"), "one entry left: no longer a duplicate");

  const bare = sampleLibrary();
  for (const item of bare.items) delete item.series;
  const old = await mount(bare);
  const card = old.all(".card").find((el) => el.getAttribute("aria-label") === "Dark");
  assert.match(card.querySelector(".gnote").textContent, /Open them to see what each one holds/, "a server that says nothing of the folders");
  assert.deepEqual([...card.querySelectorAll(".copy .cline")].map((el) => el.textContent), ["Entry no. 1", "Entry no. 2"]);
  assert.equal(card.querySelector(".copy .btn.strong"), null, "nothing to merge without the folders");
});

test("buttons that many rows have are named after their row, and a report is announced", async () => {
  const page = await mount(sampleLibrary());
  const names = page.all("button").map((el) => el.getAttribute("aria-label") || el.textContent);
  const twice = names.filter((name, i) => names.indexOf(name) !== i);
  assert.deepEqual(twice, [], "two buttons of the page share a name");
  const dune = page.doc.querySelector(".card");
  assert.equal(dune.querySelector(".btn.dghost").getAttribute("aria-label"), "Move this copy to the trash: Dune.2021.1080p.BluRay.x264-GROUP.mkv");
  assert.equal(dune.querySelector(".xlink").getAttribute("aria-label"), "TMDB: Dune");
  assert.equal(dune.querySelector(".ck").getAttribute("aria-label"), "Select Dune");

  await page.click(".card button.btn.ghost", "Not a duplicate");
  assert.deepEqual([page.report().getAttribute("role"), page.report().getAttribute("aria-live")], ["status", "polite"]);
  assert.equal(page.doc.activeElement, page.report(), "the report takes the focus");
});

test("the Incomplete sagas tab shows the TMDB sagas with their requests, and the holes read from the titles", async () => {
  const page = await mount(sampleLibrary());
  await page.tab("Incomplete sagas");
  assert.equal(page.doc.querySelector('button.tab[aria-selected="true"] .tl').textContent, "Incomplete sagas");
  assert.deepEqual(page.titles(), ["Alien Collection", "Dr. Mabuse Collection", "Rocky II"]);
  const [alien, mabuse, rocky] = page.all(".card");
  assert.deepEqual([...alien.querySelectorAll(".tile .t")].map((el) => el.textContent), ["Aliens", "Alien 3"]);
  assert.equal(alien.querySelector(".prog").textContent, "1 of 3 films owned2 missingTMDB");
  assert.deepEqual([...alien.querySelectorAll(".segs i")].map((el) => el.className), ["own", "", ""]);
  assert.equal(alien.querySelector(".gact .btn.strong").textContent, "Request the missing film", "Alien 3 has no TMDB id: one film to ask for");
  assert.deepEqual([...alien.querySelectorAll(".tile .ta")].map((el) => el.textContent), ["Request", ""]);
  assert.deepEqual([...mabuse.querySelectorAll(".tile .ta")].map((el) => el.textContent), ["Requested", "Request"], "requestStatus shows as a state");
  assert.equal(rocky.querySelector(".meta").textContent, "missing number 1present: 2, 3from the numbers in the titles");
  assert.equal(page.calls("media.list").length, 2, "switching tabs reads nothing again");

  await page.click(".tile button.btn", "Request");
  assert.deepEqual(page.calls("media.request"), [[[{ type: "movie", tmdbId: 679 }]]]);
  assert.deepEqual(page.calls("toast"), [["success", "1 film requested"]]);
  assert.equal(page.all(".card")[0].querySelector(".gact").textContent, "Ignore", "nothing left to ask for in that saga");
  assert.deepEqual([...page.all(".card")[0].querySelectorAll(".tile .ta")].map((el) => el.textContent), ["Requested", ""]);
});

test("a bulk request asks for the missing films of the selected sagas and reports; what Evey left out is not offered again", async () => {
  const page = await mount(sampleLibrary());
  await page.tab("Incomplete sagas");
  const bar = () => page.doc.querySelector(".selbar");
  assert.equal(bar().textContent, "Select all (3)3 sagas · 5 films missing");
  await page.tick(bar().querySelector(".ck"));
  assert.equal(bar().querySelector(".cnt").textContent, "3 selected");
  assert.equal(bar().querySelector(".sum").textContent, "5 films missing");
  assert.ok(page.all(".card").every((card) => card.classList.contains("picked") && card.querySelector(".ck").checked));
  assert.deepEqual([...bar().querySelectorAll(".acts .btn")].map((btn) => btn.textContent), ["Ignore", "Request the missing films"]);

  page.evey.nextRequest = {
    requested: [{ type: "movie", tmdbId: 679, requestId: "r1" }],
    skipped: [{ type: "movie", tmdbId: 5741, reason: "in_library" }],
    failed: [],
    automations: 1,
  };
  await page.click(".selbar button.btn.primary", "Request the missing films");
  assert.deepEqual(page.calls("media.request"), [[[{ type: "movie", tmdbId: 679 }, { type: "movie", tmdbId: 5741 }]]], "the requested film is left out");
  const report = page.report();
  assert.equal(report.querySelector("h2").textContent, "1 film requested");
  assert.deepEqual([...report.querySelectorAll(".rchips .chip")].map((el) => el.textContent), ["1 done", "1 left out"]);
  assert.equal(report.querySelector(".rlines .skip").textContent, "The Thousand Eyes of Dr. Mabusealready in a library");
  assert.equal(report.querySelector(".rfoot").textContent, "They wait in Evey's requests until an automation picks them up.Hide details");
  assert.equal(bar().querySelector(".cnt").textContent, "Select all (3)", "the selection went with the action");
  assert.equal(page.byText("button", "Request"), undefined, "requested or in a library: no film offers Request any more");
});

test("the Missing episodes tab lists each series season by season, with nothing to request", async () => {
  const page = await mount(sampleLibrary());
  await page.tab("Missing episodes");
  assert.deepEqual(page.titles(), ["Dark", "Home Videos"]);
  const seasons = page.all(".card")[0].querySelectorAll(".season");
  assert.equal(seasons[0].tagName, "DETAILS");
  assert.equal(seasons[0].querySelector("summary").textContent, "Season 2episodes 1-3, 54 missingTMDB");
  assert.equal(seasons[1].tagName, "DIV", "a whole season has nothing to unfold");
  assert.equal(seasons[1].textContent, "Season 3the whole seasonTMDB");
  assert.deepEqual([...seasons[0].querySelectorAll(".eps .no")].map((el) => el.textContent), ["E01", "E02", "E03", "E05"]);
  assert.equal(page.byText("button", "Request"), undefined, "Evey has no request for a series or a season");

  await page.tick(page.all(".card .ck")[1]);
  assert.equal(page.doc.querySelector(".selbar .cnt").textContent, "1 selected");
  assert.deepEqual(page.all(".selbar .acts .btn").map((btn) => btn.textContent), ["Ignore"]);
  await page.click(".selbar .acts button", "Ignore");
  assert.deepEqual(page.titles(), ["Dark"]);
  assert.equal(page.report().querySelector("h2").textContent, "1 item ignored");
  assert.deepEqual(page.calls("prefs.set"), [["dismissed", '["series:numbered"]']]);
  await page.click(".report button", "Undo");
  assert.deepEqual(page.titles(), ["Dark", "Home Videos"]);
  assert.equal(page.report().querySelector("h2").textContent, "Undone: everything is back where it was.");
});

test("\"Keep the best\" sends the spares' ids to Evey, reports, and Undo brings them back", async () => {
  const page = await mount(sampleLibrary());
  await page.click(".card button.btn.strong", "Keep the best, trash the 2 others");

  assert.deepEqual(page.calls("media.trash"), [[["dune-hd", "dune-sd"]]]);
  assert.deepEqual(page.evey.library().filter((item) => item.title === "Dune").map((item) => item.id), ["dune-4k"]);
  assert.deepEqual(page.titles(), ["Alien", "Dark", "Heat"]);
  const report = page.report();
  assert.equal(report.querySelector("h2").textContent, "2 files moved to the trash");
  assert.equal(report.querySelector(".rchips").textContent, "1 done");
  assert.equal(report.querySelector(".rlines").hidden, true, "all went through: the details stay folded");
  assert.equal(report.querySelector(".rlines").textContent, "Dune (2021)2 copies moved, 14.9 GB");
  assert.deepEqual(page.calls("toast"), []);
  assert.equal(page.all("button.tab .tn")[3].textContent, "5", "the Trash tab follows");

  await page.click(".report button.link", "Details");
  assert.equal(page.report().querySelector(".rlines").hidden, false);
  assert.equal(page.byText(".report button.link", "Hide details").getAttribute("aria-expanded"), "true");

  await page.click(".report button.btn", "Undo");
  assert.deepEqual(page.calls("media.restore"), [[["/library/.evey-trash/Dune.2021.1080p.BluRay.x264-GROUP.mkv", "/library/.evey-trash/dune 720p.mkv"]]]);
  assert.deepEqual(page.titles(), ["Dune", "Alien", "Dark", "Heat"]);
  assert.equal(page.report().querySelector("h2").textContent, "Undone: everything is back where it was.");
  await page.click(".report button.icb");
  assert.equal(page.report(), null, "a report can be dismissed");
  page.dom.window.close(); // drops the two reads an undo schedules for later
});

test("an undo that only partly worked says what came back and what did not", async () => {
  const page = await mount(sampleLibrary());
  await page.click(".card button.btn.strong", "Keep the best");
  page.evey.media.restore = async (paths) => ({ restored: [{ trashedPath: paths[0], restoredPath: "/library/dl/a.mkv" }], failed: paths.slice(1).map((trashedPath) => ({ trashedPath, message: "place taken" })) });
  await page.click(".report button.btn", "Undo");
  const report = page.report();
  assert.ok(!report.textContent.includes("everything is back"), report.querySelector("h2").textContent);
  assert.equal(report.querySelector("h2").textContent, "Finished, with something to look at");
  assert.deepEqual([...report.querySelectorAll(".rchips .chip")].map((el) => el.textContent), ["1 done", "1 failed"]);
  assert.equal(report.querySelector(".rlines .fail").textContent, "dune 720p.mkvplace taken");
  page.dom.window.close();
});

test("selecting groups and \"Keep the best of each\" is one call, with a report of what went, waits and failed", async () => {
  const page = await mount({ ...sampleLibrary(), pendingIds: ["alien-b"] });
  const bar = () => page.doc.querySelector(".selbar");
  assert.equal(bar().getAttribute("role"), "region");
  assert.equal(bar().textContent, "Select all (4)4 groups · 17.7 GB to recover");

  await page.tick(page.all(".card .ck")[0]);
  assert.ok(bar().classList.contains("on"));
  assert.equal(bar().querySelector(".ck").indeterminate, true, "some, not all");
  assert.equal(bar().querySelector(".cnt").textContent, "1 selected");
  assert.equal(bar().querySelector(".sum").textContent, "14.9 GB to recover");

  await page.tick(bar().querySelector(".ck"));
  assert.equal(bar().querySelector(".cnt").textContent, "4 selected");
  assert.equal(bar().querySelector(".ck").checked, true);
  assert.deepEqual([...bar().querySelectorAll(".acts .btn")].map((btn) => btn.textContent), ["Not duplicates", "Keep the best of each"]);

  page.evey.nextTrash = {
    trashed: [{ id: "dune-hd", trashedPath: "/library/.evey-trash/a.mkv" }, { id: "alien-b", trashedPath: "/library/.evey-trash/b.mkv", pending: true }],
    failed: [{ id: "dune-sd", message: "permission denied" }],
  };
  await page.click(".selbar button.btn.primary", "Keep the best of each");
  assert.deepEqual(page.calls("media.trash"), [[["dune-hd", "dune-sd", "alien-b"]]], "the spares of every group, in one call");
  const report = page.report();
  assert.ok(report.classList.contains("mixed"));
  assert.equal(report.querySelector("h2").textContent, "Finished, with something to look at");
  assert.deepEqual([...report.querySelectorAll(".rchips .chip")].map((el) => el.textContent), ["1 done", "1 in progress", "1 failed"]);
  assert.equal(report.querySelector(".rlines").hidden, false, "something to look at: the details are open");
  assert.equal(report.querySelector(".rlines .fail").textContent, "Dune (2021) - dune 720p.mkvpermission denied");
  assert.ok(report.querySelector(".rlines .prog").textContent.startsWith("Alien (1979) - Alien 720p.mkvIn progress, copying to another disk."));
  assert.equal(page.byText(".report button", "Undo"), undefined, "Undo waits for the copy to end");
  assert.equal(bar().querySelector(".cnt").textContent, "Select all (3)", "the selection is cleared, the group still copying is out of the list");

  await page.click(".report button.link", "See the trash");
  assert.equal(page.doc.querySelector('button.tab[aria-selected="true"] .tl').textContent, "Trash");
  page.dom.window.close(); // drops the poll of the copy still running
});

test("\"Keep this one\" changes the kept copy, the size to recover and what the group button sends", async () => {
  const page = await mount(sampleLibrary());
  const dune = () => page.all(".card")[0];
  const alien = page.all(".card")[1];
  await page.click(".copy button.btn", "Keep this one");
  assert.equal(dune().querySelector(".copy.best .res").textContent, "1080p");
  assert.equal(dune().querySelector(".copy.best .tag").textContent, "Kept copy");
  assert.equal(dune().querySelector(".meta b").textContent, "59.6 GB to recover");
  assert.equal(page.all("button.tab .ts")[0].textContent, "62.4 GB to recover", "the totals follow");
  assert.equal(page.doc.querySelector(".selbar .sum").textContent, "4 groups · 62.4 GB to recover");
  assert.equal(page.all(".card")[1], alien, "the other groups are not drawn again");
  await page.click(".card button.btn.strong", "Keep the chosen copy, trash the 2 others");
  assert.deepEqual(page.calls("media.trash"), [[["dune-4k", "dune-sd"]]]);
});

test("tick a group, THEN \"Keep this one\", then \"Keep the best of each\": the copy chosen to be kept is never sent", async () => {
  const page = await mount({
    items: [copy("a-best", "Heat", 1995, "/l/Heat.1080p.GRP.mkv", 1080, Math.round(4.24 * GB)), copy("a-other", "Heat", 1995, "/l/Heat.1080p.mkv", 1080, Math.round(4.21 * GB))],
  });
  await page.tick(page.doc.querySelector(".card .ck"));
  assert.equal(page.doc.querySelector(".selbar .sum").textContent, "4.2 GB to recover");
  await page.click(".copy .btn", "Keep this one");
  // The bar reads the same to the first decimal: nothing in it tells the plan changed.
  assert.equal(page.doc.querySelector(".selbar .sum").textContent, "4.2 GB to recover");
  assert.equal(page.doc.querySelector(".copy.best .path").title, "/l/Heat.1080p.mkv", "the page shows the other copy as kept");
  await page.click(".selbar .btn", "Keep the best of each");
  assert.deepEqual(page.calls("media.trash"), [[["a-best"]]], "the kept copy a-other stays");
});

test("\"Trash\" on one copy sends that id alone; \"Not a duplicate\" is saved, reported and undone", async () => {
  const page = await mount(sampleLibrary());
  page.byText("button.btn.dghost", "Trash").focus();
  await page.click("button.btn.dghost", "Trash");
  assert.deepEqual(page.calls("media.trash"), [[["dune-hd"]]]);
  assert.equal(page.report().querySelector("h2").textContent, "1 file moved to the trash");

  await page.click("button.btn.ghost", "Not a duplicate");
  assert.deepEqual(page.titles(), ["Alien", "Dark", "Heat"]);
  assert.deepEqual(page.calls("prefs.set"), [["dismissed", '["dup:dune-4k,dune-sd"]']]);
  assert.equal(page.report().querySelector("h2").textContent, "1 group set aside as not duplicates");
  await page.click("button.link", "Show them again");
  assert.deepEqual(page.titles(), ["Dune", "Alien", "Dark", "Heat"]);
});

test("while Evey confirms, the button that waits says so and the others that would ask Evey are disabled", async () => {
  let release;
  const page = await mount(sampleLibrary(), (evey) => {
    const real = evey.media.trash;
    evey.media.trash = async (ids) => { await new Promise((resolve) => (release = resolve)); return real(ids); };
  });
  const keep = page.byText(".card button.btn.strong", "Keep the best, trash the 2 others");
  keep.focus();
  keep.click();
  await until(() => release, "Evey to be asked");
  const waiting = page.byText(".card button.btn.strong", "Keep the best, trash the 2 others");
  assert.equal(waiting, keep, "the card is not drawn again for it");
  assert.deepEqual([waiting.getAttribute("aria-busy"), waiting.getAttribute("aria-disabled"), waiting.disabled], ["true", "true", false]);
  assert.equal(page.doc.activeElement, keep, "it keeps the focus");
  const hostButtons = page.all("button[data-action]").filter((el) => el !== waiting);
  assert.ok(hostButtons.length > 3 && hostButtons.every((el) => el.disabled), "no second confirmation can be asked for");
  assert.ok(page.byText(".card button.btn.ghost", "Not a duplicate").disabled === false, "what does not go to Evey stays live");
  page.all(".card button.btn.dghost")[2].click(); // a disabled button does nothing
  release();
  await page.settle();
  assert.equal(page.calls("media.trash").length, 1);
  assert.ok(page.all("button[data-action]").every((el) => !el.disabled && !el.hasAttribute("aria-busy")), "all live again");
});

test("a report lands on the tab its action started on, and does not wipe what was ticked elsewhere meanwhile", async () => {
  let release;
  const page = await mount(sampleLibrary(), (evey) => {
    const real = evey.media.trash;
    evey.media.trash = async (ids) => { await new Promise((resolve) => (release = resolve)); return real(ids); };
  });
  page.byText(".card .btn", "Keep the best").click();
  await until(() => release, "Evey to be asked");
  page.byText("button.tab", "Incomplete sagas").click();
  page.doc.querySelector(".card .ck").click();
  assert.equal(page.all(".card .ck").filter((box) => box.checked).length, 1);
  release();
  await page.settle();
  assert.equal(page.report(), null, "no trash report on the sagas tab");
  assert.equal(page.all(".card .ck").filter((box) => box.checked).length, 1, "the sagas selection stays");
  await page.tab("Duplicates");
  assert.equal(page.report().querySelector("h2").textContent, "2 files moved to the trash", "it waits where the action was started");
});

test("a host that refuses a call as not permitted loses the feature: no Trash tab, no Request button, no raw error", async () => {
  const page = await mount(sampleLibrary(), (evey) => {
    evey.media.request = async () => { throw new Error("method not permitted: media.request"); };
    evey.media.trashed = async () => { throw new Error("method not permitted: media.trashed"); };
  });
  assert.deepEqual(page.all("button.tab .tl").map((el) => el.textContent), ["Duplicates", "Incomplete sagas", "Missing episodes"]);
  assert.equal(page.doc.querySelector(".tabs").style.getPropertyValue("--lb-tabs"), "3");
  await page.tab("Incomplete sagas");
  await page.click(".tile .btn", "Request");
  assert.equal(page.byText("button", "Request"), undefined, "not offered again");
  assert.deepEqual(page.calls("toast"), [["info", "Evey does not offer this here: it needs the plugin's permission, and the admin page in a web browser."]]);
  await page.tab("Duplicates");
  await page.click(".card button.btn.strong", "Keep the best");
  assert.equal(page.byText(".report button", "See the trash"), undefined, "no Trash tab to go to");
});

test("the cooldown after a \"no\" is said calmly, never as a raw host error", async () => {
  const page = await mount(sampleLibrary(), (evey) => {
    let asked = 0;
    evey.media.trash = async () => { throw new Error(asked++ ? "a confirmation was just refused: wait a moment before asking again" : "cancelled"); };
  });
  await page.click(".card .btn", "Keep the best");
  assert.deepEqual(page.calls("toast"), [], "a no says nothing");
  await page.click(".card .btn", "Keep the best");
  assert.deepEqual(page.calls("toast"), [["info", "Evey just took a no for an answer: wait a moment before asking again."]]);
  assert.ok(page.byText(".card .btn", "Keep the best"), "the button stays: asking again later works");
});

test("a failed re-read keeps the loaded page, with a discreet word and a way to try again", async () => {
  const page = await mount(sampleLibrary());
  await page.click(".card .btn", "Keep the best");
  const list = page.evey.media.list;
  page.evey.media.list = async () => { throw new Error("502"); };
  await page.click(".report .btn", "Undo");
  assert.ok(page.all(".card").length > 0, "the page became: " + page.doc.querySelector("[role=tabpanel]").textContent.slice(0, 80));
  assert.equal(page.doc.querySelector(".stale").textContent, "Could not read the libraries again, this is what was read before: 502 Try again");
  page.evey.media.list = list;
  await page.click(".stale button", "Try again");
  assert.equal(page.doc.querySelector(".stale"), null);
  assert.deepEqual(page.titles(), ["Dune", "Alien", "Dark", "Heat"]);
  page.dom.window.close();
});

test("the filter narrows the list as it is typed, keeps the focus, and reads nothing again", async () => {
  const page = await mount(sampleLibrary());
  const input = page.doc.querySelector(".tools input");
  const [dune, alien] = page.all(".card");
  assert.equal(input.getAttribute("aria-label"), "Filter by title");
  input.focus();
  await page.type("ALI");
  assert.deepEqual(page.titles(), ["Alien"]);
  assert.equal(page.doc.activeElement, input, "the field keeps the focus while the list changes");
  assert.equal(page.doc.querySelector(".tools input"), input, "and is the same node");
  assert.equal(page.doc.querySelector(".selbar .cnt").textContent, "Select all (1)", "select all means what the filter shows");
  assert.equal(page.doc.querySelector(".tools .clr").hidden, false);

  await page.type("casab");
  assert.deepEqual(page.titles(), []);
  assert.equal(page.doc.querySelector(".blank h2").textContent, "Nothing matches “casab”");
  await page.click(".blank button", "Clear the filter");
  assert.deepEqual(page.titles(), ["Dune", "Alien", "Dark", "Heat"]);
  assert.equal(input.value, "");
  assert.ok(page.all(".card")[0] === dune && page.all(".card")[1] === alien, "the cards that left come back as they were, not drawn again");

  await page.choose(".by-order select", "title");
  assert.deepEqual(page.titles(), ["Alien", "Dark", "Dune", "Heat"]);
  assert.equal(page.all(".card")[2], dune, "a new order moves the cards, it does not draw them again");
  assert.equal(page.calls("media.list").length, 2, "filtering and sorting read nothing again");
});

function manyGroups(n) {
  const items = [];
  for (let i = 0; i < n; i++) {
    const title = "Film " + String(i).padStart(3, "0");
    items.push(copy("g" + i + "-4k", title, 2000, "/l/" + title + " 2160p.mkv", 2160, 60 * GB), copy("g" + i + "-hd", title, 2000, "/l/" + title + " 1080p.mkv", 1080, 30 * GB));
  }
  return items;
}

test("a long list is drawn a screen at a time, posters included, while \"Select all\" covers every row", async () => {
  const page = await mount({ items: manyGroups(450) });
  assert.equal(page.all(".card").length, 30);
  assert.equal(page.calls("media.poster").length, 30, "posters only for the cards drawn");
  assert.equal(page.doc.querySelector(".more").textContent, "Show more (420 left)");
  await page.click("button.more");
  assert.equal(page.all(".card").length, 60);

  await page.tick(page.doc.querySelector(".selbar .ck"));
  assert.equal(page.doc.querySelector(".selbar .cnt").textContent, "450 selected", "every row the filter shows, drawn or not");
  await page.type("film 44");
  assert.equal(page.doc.querySelector(".selbar .cnt").textContent, "10 selected", "a filter narrows the selection to what it shows");
  await page.type("");

  // Evey takes 200 ids per confirmation: a no on the second one keeps the first.
  let confirmations = 0;
  const real = page.evey.media.trash;
  page.evey.media.trash = async (ids) => {
    if (++confirmations === 2) { page.evey.calls.push({ name: "media.trash", args: [ids] }); throw new Error("cancelled"); }
    return real(ids);
  };
  await page.click(".selbar .btn", "Keep the best of each");
  assert.deepEqual(page.calls("media.trash").map(([ids]) => ids.length), [200, 200]);
  assert.ok(page.calls("media.trash").flat(2).every((id) => id.endsWith("-hd")), "only spares, never a best copy");
  assert.match(page.report().querySelector("h2").textContent, /^200 files moved/);
  assert.deepEqual(page.calls("toast"), []);
  assert.equal(page.doc.querySelector(".selbar .cnt").textContent, "Select all (250)");
});

test("the Trash tab lists the files, filters by text and library, sorts, and restores one", async () => {
  const page = await mount(sampleLibrary());
  await page.tab("Trash");
  const names = () => page.all(".trow:not(.thead) .tt").map((el) => el.textContent.slice(0, 7));
  assert.equal(page.doc.querySelector(".tsum .big").textContent, "3 files in the trash, 32.6 GB on disk");
  assert.equal(page.byText(".tsum button", "Empty the trash").textContent, "Empty the trash - 32.6 GB");
  assert.deepEqual(names(), ["The Gen", "Charade", "The Kid"], "newest first");
  const first = page.doc.querySelector(".trow:not(.thead)");
  assert.equal(first.querySelector(".path").textContent, "/library/films/");
  assert.equal(first.querySelector(".c.lib").textContent, "Films 4K");
  assert.equal(first.querySelector(".size").textContent, "22.4 GB");
  assert.ok(page.byText(".sub", "+3 companion files"));
  assert.equal(first.querySelector(".btn.dghost").getAttribute("aria-label"), "Delete for good: The General (1926) - 2160p.mkv");

  await page.choose(".by-order select", "smallest");
  assert.deepEqual(names(), ["The Kid", "Charade", "The Gen"]);
  await page.choose(".by-library select", "films");
  assert.deepEqual(names(), ["The Kid", "Charade"]);
  await page.type("kid");
  assert.deepEqual(names(), ["The Kid"]);
  await page.type("general");
  assert.equal(page.doc.querySelector(".blank h2").textContent, "Nothing matches “general”");
  await page.click(".blank button", "Clear the filter");
  assert.deepEqual(names(), ["The Kid", "Charade", "The Gen"], "the library filter is cleared too");

  await page.click(".trow button.btn.strong", "Restore");
  assert.deepEqual(page.calls("media.restore"), [[["/library/.evey-trash/The Kid (1921) - 720p.mkv"]]], "one file restores at once");
  assert.equal(page.report().querySelector("h2").textContent, "1 file restored");
  assert.equal(page.byText(".report button", "Undo"), undefined);
  assert.deepEqual(names(), ["Charade", "The Gen"]);
  page.dom.window.close(); // drops the two reads a restore schedules for later
});

test("the Trash tab: a bulk restore is reviewed, a bulk delete and \"Empty the trash\" go to Evey's confirmation", async () => {
  const page = await mount(sampleLibrary());
  await page.tab("Trash");
  const boxes = () => page.all(".trow:not(.thead) .ck");
  await page.tick(boxes()[0]);
  await page.tick(boxes()[1]);
  assert.equal(page.doc.querySelector(".selbar .sum").textContent, "30.7 GB");
  assert.equal(page.all(".trow.picked").length, 2);
  assert.deepEqual(page.all(".selbar .acts .btn").map((btn) => btn.textContent), ["Delete for good", "Restore"]);

  await page.click(".selbar .acts button", "Restore");
  assert.deepEqual(page.calls("media.restore"), [], "nothing moves before the review");
  const review = () => page.doc.querySelector(".panel:not(.report)");
  assert.equal(review().querySelector("h2").textContent, "Review: restore 2 files");
  assert.equal(page.doc.querySelector(".tlist"), null, "the review stands in for the list");
  await page.tick(review().querySelector(".rvr .icb")); // leaves The General out
  assert.equal(review().querySelector("h2").textContent, "Review: restore 1 file");
  await page.click(".pacts button", "Back");
  assert.equal(page.doc.querySelector(".selbar .cnt").textContent, "1 selected", "back keeps the selection");

  await page.click(".selbar .acts button", "Delete for good");
  assert.deepEqual(page.calls("media.purge"), [[["/library/.evey-trash/Charade (1963) - 1080p.mkv"]]]);
  assert.equal(page.report().querySelector("h2").textContent, "1 file deleted for good, 8.4 GB freed");
  assert.equal(page.byText(".report button", "Undo"), undefined, "a deletion has no way back");

  await page.click(".tsum button", "Empty the trash");
  assert.deepEqual(page.calls("media.purge").at(-1), [{ all: true }]);
  assert.equal(page.report().querySelector("h2").textContent, "2 files deleted for good, 24.2 GB freed");
  assert.equal(page.doc.querySelector(".blank h2").textContent, "The trash is empty");
  assert.equal(page.all("button.tab .ts")[3].textContent, "empty");
});

test("the tabs take the arrow keys, and switching clears the selection", async () => {
  const page = await mount(sampleLibrary());
  await page.tick(page.all(".card .ck")[0]);
  const tabs = page.all("button.tab");
  tabs[0].focus();
  const press = (key) => page.fire(page.doc.activeElement, "keydown", { key });
  await press("ArrowRight");
  assert.equal(page.doc.activeElement, tabs[1]);
  assert.equal(tabs[1].getAttribute("aria-selected"), "true");
  await press("End");
  assert.equal(page.doc.activeElement, tabs[3]);
  await press("ArrowRight");
  assert.equal(page.doc.activeElement, tabs[0], "the walk wraps");
  assert.equal(page.all(".card.picked").length, 0);
  assert.equal(page.doc.querySelector(".selbar .cnt").textContent, "Select all (4)");
});

test("links and Open go through the host", async () => {
  const page = await mount(sampleLibrary());
  await page.click("button.xlink", "TMDB");
  await page.click("button.xlink", "IMDb");
  await page.click("button.btn.ghost", "Open");
  assert.deepEqual(page.calls("openExternal"), [["https://www.themoviedb.org/movie/438631"], ["https://www.imdb.com/title/tt1160419/"]]);
  assert.deepEqual(page.calls("navigate"), [["/media/dune-4k"]]);
});

test("a render keeps what did not change: the focus, an opened season, the other cards, a ticked box", async () => {
  const page = await mount(sampleLibrary());
  const tab = page.byText("button.tab", "Missing episodes");
  tab.focus();
  await page.tick(tab);
  assert.equal(page.doc.activeElement, tab, "the tab clicked keeps the focus");

  const [dark] = page.all(".card");
  const season = dark.querySelector("details.season");
  season.open = true;
  const box = dark.querySelector(".ck");
  box.focus();
  await page.tick(box);
  assert.equal(page.all(".card")[0], dark, "a tick patches the card, it is not drawn again");
  assert.equal(page.doc.activeElement, box, "the box keeps the focus");
  await page.tick(page.all(".card")[1].querySelector(".gact .btn.ghost:last-child")); // sets Home Videos aside
  assert.equal(page.all(".card").length, 1);
  assert.equal(page.all(".card")[0], dark, "the other card is the same node");
  assert.ok(season.isConnected && season.open, "its opened season stays open");

  await page.tab("Duplicates");
  const alien = page.all(".card")[1];
  const trashAlien = alien.querySelector(".btn.dghost");
  trashAlien.focus();
  page.evey.nextTrash = new Error("cancelled");
  await page.tick(trashAlien);
  assert.equal(page.all(".card")[1], alien, "a card whose button waited is still that card");
  assert.equal(page.doc.activeElement, trashAlien, "and the button still has the focus");
});

test("two tabs' regions are never taken for one another", async () => {
  const page = await mount({});
  assert.equal(page.doc.querySelector(".blank h2").textContent, "No duplicates");
  assert.ok(page.doc.querySelector(".blank.good svg.ic.xl"));
  await page.tab("Incomplete sagas");
  assert.equal(page.doc.querySelector(".blank h2").textContent, "All your sagas are complete");
  await page.tab("Missing episodes");
  assert.equal(page.doc.querySelector(".blank h2").textContent, "Nothing is missing from your series");
  await page.tab("Trash");
  assert.equal(page.doc.querySelector(".blank h2").textContent, "The trash is empty");
  assert.equal(page.all(".blank").length, 1);
});

test("the page speaks French to a French host, with its decimal mark and its agreements", async () => {
  const fr = await mount({ ...sampleLibrary(), locale: "fr-FR" });
  assert.deepEqual(fr.all("button.tab .tl").map((el) => el.textContent), ["Doublons", "Sagas incomplètes", "Épisodes manquants", "Corbeille"]);
  assert.ok(fr.byText("button.btn.strong", "Garder la meilleure, les 2 autres à la corbeille"));
  assert.equal(fr.all("button.tab .ts")[0].textContent, "17,7 Go à récupérer");
  assert.equal(fr.doc.querySelector(".selbar").textContent, "Tout sélectionner (4)4 groupes · 17,7 Go à récupérer");
  assert.equal(fr.doc.querySelector(".copy.best .q").textContent, "HEVC HDR10 10-bit ·25,0 Mb/s ·EAC3 5.1", "the bitrate too");
  await fr.tick(fr.all(".card .ck")[0]);
  assert.equal(fr.doc.querySelector(".selbar .cnt").textContent, "1 sélectionné");
  await fr.tab("Sagas incomplètes");
  await fr.tick(fr.doc.querySelector(".selbar .ck"));
  assert.equal(fr.doc.querySelector(".selbar .cnt").textContent, "3 sélectionnées", "sagas are feminine");
});

test("while the libraries are read the page shows its shape, and a failed first read says so with a way to try again", async () => {
  const broken = await mount(sampleLibrary(), (evey) => { evey.media.list = async () => { throw new Error("offline"); }; });
  const alert = broken.doc.querySelector("[role=alert]");
  assert.equal(alert.textContent, "Could not read the librariesEvey did not answer. Your files are untouched.offlineTry again");
  assert.deepEqual(broken.all("button.tab .tn").map((el) => el.textContent), ["-", "-", "-", "-"]);
  let release;
  broken.evey.media.list = () => new Promise((resolve) => (release = () => resolve({ items: [], total: 0 })));
  alert.querySelector("button").click();
  await until(() => release, "the libraries to be read again");
  assert.equal(broken.doc.querySelector("[role=alert]"), null);
  assert.equal(broken.doc.querySelector("[role=status]").textContent, "Scanning the libraries...");
  assert.ok(broken.all(".sk").length > 5, "a skeleton, not a blank page");
  release();
});

test("sagas and trashed files show their poster, and a trashed file says why it is there", async () => {
  const lib = sampleLibrary();
  lib.gaps.sagas[0].posterItemId = "alien-a";
  lib.gaps.sagas[0].missing[0].posterUrl = "https://image.tmdb.org/t/p/original/aliens.jpg";
  Object.assign(lib.trash[0], { itemType: "movie", title: "Recorded", year: 1999, reason: "duplicate", keptPath: "/library/films/Recorded (1999) - 2160p.mkv", trashedBy: "admin", hasPoster: true });
  Object.assign(lib.trash[1], { itemType: "episode", seriesTitle: "Dark", season: 1, episode: 2, reason: "duplicate_episode" });
  const page = await mount(lib);

  await page.tab("Incomplete sagas");
  const alien = page.all(".card").find((card) => card.getAttribute("aria-label") === "Alien Collection");
  assert.equal(alien.querySelector(".ghead > .poster").getAttribute("data-id"), "alien-a", "a film of the saga stands for it");
  assert.deepEqual([...alien.querySelectorAll(".tile .poster")].map((el) => el.getAttribute("data-id")), ["catalog:https://image.tmdb.org/t/p/original/aliens.jpg", null], "a missing film without a poster keeps its icon");

  await page.tab("Trash");
  const rows = page.all(".trow:not(.thead)");
  const recorded = rows.find((row) => row.querySelector(".tt").textContent === "Recorded (1999)");
  assert.equal(recorded.querySelector(".poster").getAttribute("data-id"), "trash:" + lib.trash[0].trashedPath);
  assert.equal(recorded.querySelector(".why").textContent, "Duplicate: another copy of the film was kept · kept copy: Recorded (1999) - 2160p.mkv · by admin");
  assert.ok(recorded.querySelector(".path .file"), "named by the film: its file name is said with its folder");
  const episode = rows.find((row) => row.querySelector(".tt").textContent === "Dark - S01E02");
  assert.equal(episode.querySelector(".why").textContent, "Duplicate episode: the series' other folder already had it");
  assert.equal(episode.querySelector(".poster").getAttribute("data-id"), null, "no poster recorded, no call");
  const bare = rows.find((row) => !row.querySelector(".why"));
  assert.ok(bare && !bare.querySelector(".path .file"), "a file Evey kept no record of: its name is the title, no reason invented");
});
