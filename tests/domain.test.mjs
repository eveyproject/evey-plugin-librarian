// The pure rules: titles, duplicates, saga holes, quality, plan, formats,
// rows, selection, requests and reports.
import { test } from "node:test";
import assert from "node:assert/strict";

import { dupKey, holeKey, isSagaKey, isSeriesKey } from "../src/domain/dismissal.js";
import { findDuplicates, sameWork } from "../src/domain/duplicates.js";
import { ageOf, episodeCode, formatSize, ranges, splitPath, yearOf } from "../src/domain/format.js";
import { countMissingEpisodes, countWholeSeasons, isFlatSeason } from "../src/domain/gaps.js";
import { imdbUrl, tmdbUrl } from "../src/domain/links.js";
import { plan, seriesFiles, sizeOf, sortCopies } from "../src/domain/plan.js";
import { bestOf, better, qualityLine, resolutionTier } from "../src/domain/quality.js";
import { isEmptyReport, purgeReport, requestReport, restoreReport, setAsideReport, trashReport } from "../src/domain/report.js";
import { isRequestable, isRequested, requestItems, settledBy } from "../src/domain/requests.js";
import { arrange, byTitle, duplicateRow, holeRow, least, librariesOf, most, movesOf, sagaRow, seriesRow, spareOf, trashRow } from "../src/domain/rows.js";
import { pickedOf, sumOf, toggleAll } from "../src/domain/selection.js";
import { findSagaHoles } from "../src/domain/sagas.js";
import { fileWords, fold, normTitle, sagaKey } from "../src/domain/titles.js";

const movie = (id, title, year) => ({ id, title, year, type: "MEDIA_ITEM_TYPE_MOVIE" });

test("normTitle collides accents, case, punctuation and leading articles", () => {
  assert.equal(normTitle("L'Été meurtrier"), normTitle("l ete MEURTRIER!"));
  assert.equal(normTitle("The Matrix"), normTitle("Matrix"));
  assert.notEqual(normTitle("Matrix"), normTitle("Matrix Reloaded"));
});

test("sagaKey reads arabic and roman numbering, and part/chapter wrappers", () => {
  assert.deepEqual(sagaKey("Rocky III"), { base: "rocky", num: 3 });
  assert.deepEqual(sagaKey("Iron Man 2"), { base: "iron man", num: 2 });
  assert.deepEqual(sagaKey("Halloween part 4"), { base: "halloween", num: 4 });
  assert.deepEqual(sagaKey("Rocky"), { base: "rocky", num: 1 });
  // A year-like trailing number is NOT an episode.
  assert.equal(sagaKey("Blade Runner 2049").num, 1);
});

test("fileWords keeps the words that name the work and sets the edition apart", () => {
  assert.deepEqual([...fileWords("/films/Dune.2021.1080p.BluRay.x264-GROUP.mkv").words], ["dune", "group"]);
  const cut = fileWords("C:\\films\\Edge of Tomorrow - 3D - Extended - 1080p.mkv");
  assert.deepEqual([...cut.words], ["edge", "of", "tomorrow"]);
  assert.equal(cut.edition, "3d+extended");
  // A word that is also an Object.prototype member is a word like another.
  assert.deepEqual([...fileWords("/films/Constructor.mkv").words], ["constructor"]);
});

test("findDuplicates groups same-title watchables of one year, never another year's film", () => {
  const dups = findDuplicates([
    movie("a", "Dune", 2021),
    movie("b", "Dune", 2021),
    movie("c", "Dune", 1984),
    movie("d", "Alien", 1979),
    { id: "e", title: "Dune", type: "MEDIA_ITEM_TYPE_EPISODE" }, // never counted
  ]);
  assert.equal(dups.length, 1);
  assert.deepEqual(dups[0].entries.map((e) => e.id).sort(), ["a", "b"]);
});

test("findDuplicates lists the largest groups first and tolerates no input", () => {
  const dups = findDuplicates([
    movie("a1", "Alien", 1979), movie("a2", "Alien", 1979),
    movie("d1", "Dune", 2021), movie("d2", "Dune", 2021), movie("d3", "Dune", 2021),
  ]);
  assert.deepEqual(dups.map((g) => g.title), ["Dune", "Alien"]);
  assert.deepEqual(findDuplicates(undefined), []);
});

test("findSagaHoles reports missing numbers, including a missing first episode", () => {
  const holes = findSagaHoles([
    movie("r2", "Rocky II", 1979),
    movie("r3", "Rocky III", 1982),
    movie("h1", "Halloween", 1978),
    movie("h2", "Halloween 2", 1981),
    movie("b2", "Blade II", 2002), // lone numbered entry: a choice, not a hole
  ]);
  assert.equal(holes.length, 1);
  assert.equal(holes[0].base, "rocky");
  assert.deepEqual(holes[0].missing, [1]);
  assert.deepEqual(holes[0].have, [2, 3]);
  assert.equal(holes[0].sample.id, "r2");
});

test("findSagaHoles: a title that is an Object.prototype member is a title like another", () => {
  const holes = findSagaHoles([movie("c1", "Constructor", 2001), movie("c3", "Constructor 3", 2005)]);
  assert.deepEqual(holes.map((h) => [h.base, h.missing]), [["constructor", [2]]]);
});

// Real false positives seen on a library: none of these is a spare copy.
const film = (id, title, year, filePath, durationMs, extra = {}) =>
  ({ id, title, year, type: "MEDIA_ITEM_TYPE_MOVIE", filePath, quality: { durationMs: String(durationMs) }, ...extra });

test("findDuplicates: three different shows matched to one title stay apart by their file names", () => {
  const dups = findDuplicates([
    film("ny", "Les Experts", 1992, "/media/dvdrip/LES EXPERTS NEW YORK .avi", 2_600_000),
    film("mi", "Les Experts", 1992, "/media/dvdrip/LES EXPERTS MIAMI .avi", 2_600_000),
    film("lv", "Les Experts", 1992, "/media/dvdrip/LES EXPERTS LAS VEGAS .avi", 2_600_000),
  ]);
  assert.equal(dups.length, 0);
});

test("findDuplicates: the same title in different years is another film, never a duplicate", () => {
  assert.equal(findDuplicates([
    film("a", "The Colony", 2026, "/media/films/Colony - 1080P.mkv", 6_000_000),
    film("b", "The Colony", 2013, "/media/films/The colony - 1080P.mkv", 5_700_000),
  ]).length, 0);
  assert.equal(findDuplicates([
    film("c", "Die Alone", 2024, "/media/films/Die alone - 1080P.mkv", 5_800_000),
    film("d", "Die Alone", 2020, "/media/films/Alone - 1080P.mkv", 5_900_000),
  ]).length, 0);
});

test("findDuplicates: a misidentified film of another length is not a copy", () => {
  assert.equal(findDuplicates([
    film("dw", "Deadpool & Wolverine", 2024, "/media/films/Deadpool and wolverine - 2160P.mkv", 7_680_000),
    film("w", "Deadpool & Wolverine", 2024, "/media/dvdrip/Wolverine.avi", 6_420_000),
  ]).length, 0);
});

test("findDuplicates: a 3D edition is not a spare of the 2D film", () => {
  assert.equal(findDuplicates([
    film("3d", "Edge of Tomorrow", 2014, "/media/films/Edge of Tomorrow - 3D - 1080p.mkv", 6_780_000),
    film("2d", "Edge of Tomorrow", 2014, "/media/films/Edge of Tomorrow - 1080p.mkv", 6_780_000),
  ]).length, 0);
});

test("findDuplicates: true copies still group, whatever their release tags", () => {
  const dups = findDuplicates([
    film("a", "Dune", 2021, "/media/films/Dune (2021) - 2160p.mkv", 9_330_000),
    film("b", "Dune", 2021, "/media/dl/Dune.2021.1080p.BluRay.x264-GROUP.mkv", 9_310_000),
    film("c", "Dune", 2021, "/media/films/dune 720p.mkv", 9_330_000),
  ]);
  assert.equal(dups.length, 1);
  assert.equal(dups[0].entries.length, 3);
});

test("findDuplicates: without paths (not an admin) same title and year still group", () => {
  const dups = findDuplicates([movie("a", "Dune", 2021), movie("b", "Dune", 2021)]);
  assert.equal(dups.length, 1);
});

test("sameWork: lengths more than 8 % apart are two films, a missing length decides nothing", () => {
  const a = { quality: { durationMs: "6000000" } };
  assert.equal(sameWork(a, { quality: { durationMs: "5400000" } }), false);
  assert.equal(sameWork(a, { quality: { durationMs: "5700000" } }), true);
  assert.equal(sameWork(a, {}), true);
});

test("dismissal keys: a group is named by its copies, so a new copy brings it back", () => {
  const g = findDuplicates([movie("b", "Dune", 2021), movie("a", "Dune", 2021)])[0];
  assert.equal(dupKey(g), "dup:a,b");
  assert.equal(holeKey({ base: "rocky" }), "hole:rocky");
  assert.ok(isSagaKey("saga:1") && isSagaKey("hole:rocky") && !isSagaKey("series:1"));
  assert.ok(isSeriesKey("series:1") && !isSeriesKey("dup:a,b"));
});

const copy = (id, height, fileSize, extra = {}) =>
  ({ id, title: "Dune", year: 2021, type: "MEDIA_ITEM_TYPE_MOVIE", filePath: "/films/" + id + ".mkv", fileSize, quality: { height }, ...extra });

test("better ranks resolution, then HDR, bit depth, bitrate and size", () => {
  assert.ok(better(copy("a", 2160, 1), copy("b", 1080, 99)));
  assert.ok(better(copy("a", 1080, 1, { quality: { height: 1080, hdrType: "HDR10" } }), copy("b", 1080, 99)));
  assert.ok(better(copy("a", 1080, 1, { quality: { height: 1080, bitDepth: 10 } }), copy("b", 1080, 99, { quality: { height: 1080, bitDepth: 8 } })));
  assert.ok(better(copy("a", 1080, 1, { quality: { height: 1080, bitrate: "9000000" } }), copy("b", 1080, 99, { quality: { height: 1080, bitrate: 8e6 } })));
  assert.ok(better(copy("a", 1080, 2), copy("b", 1080, 1)));
  assert.equal(better(copy("a", 1080, 1), copy("b", 1080, 1)), false);
  assert.ok(better(copy("a", 480, 1), { id: "bare" }), "a copy without quality data ranks last");
});

test("bestOf keeps the first copy on a tie", () => {
  assert.equal(bestOf([copy("a", 1080, 1), copy("b", 1080, 1)]).id, "a");
  assert.equal(bestOf([]), null);
});

test("plan keeps the best copy and offers the others, files only", () => {
  const group = { title: "Dune", entries: [copy("hd", 1080, 10), copy("uhd", 2160, 50), copy("sd", 480, 2), { ...copy("nofile", 4320, 0), filePath: "" }] };
  const { best, spares } = plan(group);
  assert.deepEqual([...best], ["uhd"]);
  assert.deepEqual(spares.map((s) => s.id), ["hd", "sd"]);
  assert.equal(sizeOf(spares), 12);
});

test("plan keeps the copy the administrator chose instead of the best one", () => {
  const group = { title: "Dune", entries: [copy("hd", 1080, 10), copy("uhd", 2160, 50), copy("sd", 480, 2)] };
  const chosen = plan(group, { sd: true });
  assert.deepEqual([...chosen.best], ["sd"]);
  assert.deepEqual(chosen.spares.map((s) => s.id), ["hd", "uhd"]);
  assert.equal(sizeOf(chosen.spares), 60);
  assert.deepEqual([...plan(group, { elsewhere: true }).best], ["uhd"], "a choice made in another group changes nothing here");
  const folder = { ...copy("nofile", 4320, 0), filePath: "" };
  assert.deepEqual([...plan({ title: "Dune", entries: [...group.entries, folder] }, { nofile: true }).best], ["uhd"], "only a file can be kept");
});

test("plan leaves a group with a single file alone: series are folders", () => {
  const series = { title: "Dark", entries: [{ id: "a", type: "MEDIA_ITEM_TYPE_SERIES" }, { id: "b", type: "MEDIA_ITEM_TYPE_SERIES" }] };
  const { best, spares } = plan(series);
  assert.equal(best.size, 0);
  assert.deepEqual(spares, []);
});

test("seriesFiles reads what Evey says of a series, and nothing when it says nothing", () => {
  assert.deepEqual(seriesFiles({ series: { folder: "/s/Dark", seasons: 1, episodes: 2, size: "10" } }), { folder: "/s/Dark", seasons: 1, episodes: 2, size: 10 });
  assert.equal(seriesFiles({ series: { folder: "" } }), null);
  assert.deepEqual(["/s/Dark/S02", "/s/Dark/Season 1", "/s/Dark/Saison 03", "/s/Dark/Specials", "/s/Dark/Sopranos", "/S02"].map((folder) => seriesFiles({ series: { folder } }).folder), ["/s/Dark", "/s/Dark", "/s/Dark", "/s/Dark", "/s/Dark/Sopranos", "/S02"], "a lone season folder gives way to the series folder");
  assert.equal(seriesFiles({ id: "film" }), null);
  const entries = [{ id: "thin", series: { folder: "/a", episodes: 1 } }, { id: "full", series: { folder: "/b", episodes: 9 } }];
  assert.deepEqual(sortCopies(entries).map((e) => e.id), ["full", "thin"]);
});

test("sortCopies shows the newest year first, then the best quality", () => {
  const sorted = sortCopies([copy("sd", 480, 1), { ...copy("old", 2160, 1), year: 1984 }, copy("uhd", 2160, 1)]);
  assert.deepEqual(sorted.map((c) => c.id), ["uhd", "sd", "old"]);
});

test("resolutionTier reads the height, or the width of a cropped picture", () => {
  assert.equal(resolutionTier({ height: 2160 }), "4k");
  assert.equal(resolutionTier({ height: 800, width: 1920 }), "1080p");
  assert.equal(resolutionTier({ height: "720" }), "720p");
  assert.equal(resolutionTier({ height: 480 }), "sd");
  assert.equal(resolutionTier(undefined), "unknown");
});

test("qualityLine spells video, bitrate and audio", () => {
  const q = { height: 2160, videoCodec: "hevc", hdrType: "HDR10", bitDepth: 10, bitrate: 25e6, audioCodec: "eac3", audioChannels: 6 };
  assert.equal(qualityLine(q, false), "HEVC HDR10 10-bit · 25.0 Mb/s · EAC3 5.1");
  assert.equal(qualityLine(q, true), "2160p HEVC HDR10 10-bit · 25.0 Mb/s · EAC3 5.1");
  assert.equal(qualityLine({ audioCodec: "aac", audioChannels: 2 }), "AAC 2.0");
  assert.equal(qualityLine({ audioCodec: "aac", audioChannels: 1 }), "AAC 1.0");
  assert.equal(qualityLine({ audioCodec: "aac" }), "AAC");
  assert.equal(qualityLine(undefined), "");
  assert.equal(qualityLine(q, false, ","), "HEVC HDR10 10-bit · 25,0 Mb/s · EAC3 5.1", "the reader's decimal mark");
});

test("formatSize rounds below the gigabyte and keeps one decimal above", () => {
  const units = ["B", "KB", "MB", "GB", "TB"];
  assert.equal(formatSize(0, units), "");
  assert.equal(formatSize(900, units), "900 B");
  assert.equal(formatSize(5 * 1024 * 1024, units), "5 MB");
  assert.equal(formatSize(String(1.5 * 1024 ** 3), units), "1.5 GB");
  assert.equal(formatSize(3 * 1024 ** 5, ["o", "Ko", "Mo", "Go", "To"]), "3072.0 To");
  assert.equal(formatSize(1.5 * 1024 ** 3, ["o", "Ko", "Mo", "Go", "To"], ","), "1,5 Go", "the reader's decimal mark");
});

test("splitPath cuts a path before its file name, whatever the separator", () => {
  assert.deepEqual(splitPath("/films/Dune (2021)/Dune.mkv"), { dir: "/films/Dune (2021)/", file: "Dune.mkv" });
  assert.deepEqual(splitPath("C:\\films\\Dune.mkv"), { dir: "C:\\films\\", file: "Dune.mkv" });
  assert.deepEqual(splitPath("Dune.mkv"), { dir: "", file: "Dune.mkv" });
  assert.deepEqual(splitPath(undefined), { dir: "", file: "" });
});

test("ageOf counts in the largest unit that fits, and gives nothing for a bad date", () => {
  const now = Date.parse("2001-01-10T12:00:00Z");
  assert.deepEqual(ageOf("2001-01-10T11:59:40Z", now), { count: 0, unit: "second" });
  assert.deepEqual(ageOf("2001-01-10T09:00:00Z", now), { count: 3, unit: "hour" });
  assert.deepEqual(ageOf("2001-01-09T10:00:00Z", now), { count: 1, unit: "day" });
  assert.deepEqual(ageOf("2000-11-01T12:00:00Z", now), { count: 2, unit: "month" });
  assert.deepEqual(ageOf("2001-02-01T00:00:00Z", now), { count: 0, unit: "second" }, "a clock ahead of ours is not the future");
  assert.equal(ageOf("soon", now), null);
  assert.equal(ageOf(undefined, now), null);
});

test("fold drops case and accents and keeps the rest", () => {
  assert.equal(fold("L'Été Meurtrier"), "l'ete meurtrier");
  assert.equal(fold(undefined), "");
});

test("ranges, yearOf and episodeCode", () => {
  assert.equal(ranges([1, 2, 3, 5, 7, 8]), "1-3, 5, 7-8");
  assert.equal(ranges([]), "");
  assert.equal(yearOf("1986-07-18"), "1986");
  assert.equal(yearOf(undefined), "");
  assert.equal(episodeCode(5), "E05");
  assert.equal(episodeCode(12), "E12");
});

test("gaps counts: listed episodes, whole seasons, and seasons with nothing to unfold", () => {
  const series = { seasons: [{ season: 1, episodes: [{ episode: 1, title: "Pilot" }, { episode: 2 }] }, { season: 2, whole: true, episodes: [] }, { season: 3, whole: true, episodes: [{ episode: 1 }] }] };
  assert.equal(countMissingEpisodes(series), 3);
  assert.equal(countWholeSeasons(series), 1);
  assert.deepEqual(series.seasons.map(isFlatSeason), [false, true, true]);
  assert.equal(countMissingEpisodes({}), 0);
});

test("catalog links: TMDB by id or by search, IMDb only for a well-formed id", () => {
  assert.equal(tmdbUrl("movie", { tmdbId: "679" }), "https://www.themoviedb.org/movie/679");
  assert.equal(tmdbUrl("tv", { title: "Dark", year: 2017 }), "https://www.themoviedb.org/search/tv?query=Dark%20y%3A2017");
  assert.equal(imdbUrl("tt0090605"), "https://www.imdb.com/title/tt0090605/");
  assert.equal(imdbUrl("javascript:alert(1)"), "");
  assert.equal(imdbUrl(undefined), "");
});

const groupOf = (title, ...entries) => ({ title, entries });
const twoGroups = () => [
  groupOf("Metropolis", copy("m-hd", 1080, 10, { title: "Metropolis" }), copy("m-sd", 480, 7, { title: "Metropolis" })),
  groupOf("Nosferatu", copy("n-uhd", 2160, 16), copy("n-hd", 1080, 5), copy("n-sd", 480, 3)),
  groupOf("Été 1922", copy("e-a", 1080, 2), copy("e-b", 1080, 1)),
];
const DUP_ORDERS = { recover: most("bytes"), copies: (a, b) => b.group.entries.length - a.group.entries.length || byTitle(a, b), title: byTitle };

test("a duplicate row carries the plan and what the spares weigh, and follows a chosen copy", () => {
  const rows = twoGroups().map((group) => duplicateRow(group));
  assert.deepEqual(rows.map((row) => [row.key, row.title, row.bytes, row.chosen]), [["group:m-hd", "Metropolis", 7, false], ["group:n-uhd", "Nosferatu", 8, false], ["group:e-a", "Été 1922", 1, false]]);
  assert.deepEqual(rows[1].plan.spares.map((s) => s.id), ["n-hd", "n-sd"]);
  assert.equal(rows[1].asideKey, "dup:n-hd,n-sd,n-uhd");
  const chosen = duplicateRow(twoGroups()[1], { "n-sd": true }, { "n-hd": true });
  assert.deepEqual([chosen.bytes, [...chosen.plan.best], chosen.chosen, chosen.stalled], [21, ["n-sd"], true, ["n-hd"]]);
  assert.equal(duplicateRow(groupOf("Heat", movie("h1", "Heat", 1995), movie("h2", "Heat", 1995))).pathless, true);
  assert.equal(duplicateRow(groupOf("Dark", { id: "d1", type: "MEDIA_ITEM_TYPE_SERIES" }, { id: "d2", type: "MEDIA_ITEM_TYPE_SERIES" })).pathless, false);
});

test("what may go to the trash: the spares, never the kept copy, a pathless copy or a stranger", () => {
  const [, nosferatu] = twoGroups();
  const folder = { ...copy("nofile", 4320, 0), filePath: "" };
  const row = duplicateRow(groupOf("Nosferatu", ...nosferatu.entries, folder), { "n-hd": true });
  assert.equal(spareOf(row, "n-hd"), null, "the kept copy");
  assert.equal(spareOf(row, "n-uhd").id, "n-uhd", "the best copy is a spare once another is kept");
  assert.equal(spareOf(row, "nofile"), null);
  assert.equal(spareOf(row, "m-hd"), null);
  const series = duplicateRow(groupOf("Dark", { id: "d1", type: "MEDIA_ITEM_TYPE_SERIES" }, { id: "d2", type: "MEDIA_ITEM_TYPE_SERIES" }));
  assert.deepEqual(movesOf([row, series]).map((move) => move.targets.map((t) => t.id)), [["n-uhd", "n-sd"]], "a group with nothing to move is left out");
});

test("arrange filters whatever the case and accents, and sorts without touching its input", () => {
  const rows = twoGroups().map((group) => duplicateRow(group));
  const titles = (list) => list.map((row) => row.title);
  assert.deepEqual(titles(arrange(rows, { order: DUP_ORDERS.recover })), ["Nosferatu", "Metropolis", "Été 1922"]);
  assert.deepEqual(titles(arrange(rows, { order: DUP_ORDERS.copies })), ["Nosferatu", "Été 1922", "Metropolis"]);
  assert.deepEqual(titles(arrange(rows, { order: DUP_ORDERS.title })), ["Été 1922", "Metropolis", "Nosferatu"]);
  assert.deepEqual(titles(arrange(rows, { query: "  ETE ", order: DUP_ORDERS.title })), ["Été 1922"]);
  assert.deepEqual(titles(arrange(rows, { query: "casab", order: DUP_ORDERS.title })), []);
  assert.deepEqual(titles(rows), ["Metropolis", "Nosferatu", "Été 1922"], "the rows given keep their order");
});

const sagas = () => [
  { collectionId: "c1", name: "Fantômas Collection", owned: 2, missing: [{ title: "Juve vs. Fantômas", tmdbId: 1 }, { title: "The False Magistrate", tmdbId: "2", requestStatus: "none" }, { title: "The Murderous Corpse" }] },
  { collectionId: "c2", name: "Dr. Mabuse Collection", owned: 1, missing: [{ title: "The Testament of Dr. Mabuse", tmdbId: 3, requestStatus: "pending" }, { title: "The Thousand Eyes of Dr. Mabuse", tmdbId: 4, requestStatus: "approved" }] },
  { collectionId: "c3", name: "Flash Gordon Serials", owned: 1 },
];

test("saga rows: found by a missing film's title, sorted by what is missing", () => {
  const rows = sagas().map((saga) => sagaRow(saga));
  assert.deepEqual(rows.map((row) => [row.key, row.asideKey, row.missing]), [["saga:c1", "saga:c1", 3], ["saga:c2", "saga:c2", 2], ["saga:c3", "saga:c3", 0]]);
  assert.deepEqual(arrange(rows, { query: "testament", order: most("missing") }).map((row) => row.title), ["Dr. Mabuse Collection"]);
  assert.deepEqual(arrange(rows, { order: least("missing") }).map((row) => row.missing), [0, 2, 3]);
  assert.deepEqual(arrange(rows, { order: most("missing") }).map((row) => row.missing), [3, 2, 0]);
});

test("request eligibility: a TMDB id, no open request, and no answer of Evey yet", () => {
  const [fantomas, mabuse, flash] = sagas().map((saga) => sagaRow(saga));
  assert.deepEqual(fantomas.requestable.map((film) => film.title), ["Juve vs. Fantômas", "The False Magistrate"], "a film without a TMDB id cannot be asked for");
  assert.deepEqual(mabuse.requestable, [], "pending and approved are both requested");
  assert.deepEqual(flash.requestable, []);
  assert.ok(isRequested({ requestStatus: "approved" }) && !isRequested({ requestStatus: "none" }) && !isRequested({}));
  assert.ok(!isRequestable({ title: "x", tmdbId: 0 }) && isRequestable({ title: "x", tmdbId: "7" }));
  assert.deepEqual(requestItems([...fantomas.requestable, { title: "Juve again", tmdbId: 1 }, { title: "no id" }]), [{ type: "movie", tmdbId: 1 }, { type: "movie", tmdbId: 2 }], "each film once");

  const settled = settledBy({ requested: [{ type: "movie", tmdbId: 1, requestId: "r" }], skipped: [{ type: "movie", tmdbId: 2, reason: "in_library" }], failed: [{ type: "movie", tmdbId: 9, message: "x" }] });
  assert.deepEqual(settled, { 1: true, 2: true }, "a failure can be tried again");
  assert.deepEqual(sagaRow(sagas()[0], settled).requestable, [], "what Evey answered for is not offered again");
  assert.deepEqual(settledBy(undefined), {});
});

test("hole and series rows count what is missing", () => {
  const hole = holeRow({ base: "rocky", have: [2, 3], missing: [1], sample: movie("r2", "Rocky II", 1979) });
  assert.deepEqual([hole.key, hole.title, hole.missing], ["hole:rocky", "Rocky II", 1]);
  const rows = [{ seriesId: "a", title: "Dark", seasons: [{ season: 1, episodes: [{ episode: 1 }, { episode: 2 }] }] }, { seriesId: "b", title: "Alias" }].map(seriesRow);
  assert.deepEqual(rows.map((row) => [row.key, row.missing]), [["series:a", 2], ["series:b", 0]]);
  assert.deepEqual(arrange(rows, { order: byTitle }).map((row) => row.title), ["Alias", "Dark"]);
});

const trashed = (name, libraryId, size, trashedAt, extra = {}) =>
  ({ trashedPath: "/lib/.evey-trash/" + name, originalPath: "/lib/" + libraryId + "/" + name, libraryId, libraryName: libraryId.toUpperCase(), size, companions: 0, companionsSize: 0, trashedAt, ...extra });
const bin = () => [
  trashed("Charade (1963).mkv", "films", 9, "2001-01-03T00:00:00Z", { companions: 2, companionsSize: 1 }),
  trashed("The General (1926).mkv", "uhd", 24, "2001-01-05T00:00:00Z"),
  trashed("The Kid (1921).mkv", "films", 2, "2001-01-01T00:00:00Z"),
].map(trashRow);

test("a trash row: titled by the file name, weighed with the companions", () => {
  const [charade] = bin();
  assert.deepEqual([charade.key, charade.title, charade.dir, charade.bytes], ["/lib/.evey-trash/Charade (1963).mkv", "Charade (1963).mkv", "/lib/films/", 10]);
  assert.equal(charade.at, Date.parse("2001-01-03T00:00:00Z"));
  assert.equal(trashRow(trashed("x.mkv", "films", 1, "never")).at, 0);
});

test("the trash filters by text and by library, and sorts five ways", () => {
  const names = (how) => arrange(bin(), how).map((row) => row.title.slice(0, 7));
  assert.deepEqual(names({ order: most("at") }), ["The Gen", "Charade", "The Kid"]);
  assert.deepEqual(names({ order: least("at") }), ["The Kid", "Charade", "The Gen"]);
  assert.deepEqual(names({ order: most("bytes") }), ["The Gen", "Charade", "The Kid"]);
  assert.deepEqual(names({ order: least("bytes") }), ["The Kid", "Charade", "The Gen"]);
  assert.deepEqual(names({ order: byTitle }), ["Charade", "The Gen", "The Kid"]);
  assert.deepEqual(names({ order: byTitle, library: "films" }), ["Charade", "The Kid"]);
  assert.deepEqual(names({ order: byTitle, query: "/UHD/" }), ["The Gen"], "the path is searched too");
  assert.deepEqual(names({ order: byTitle, query: "the", library: "films" }), ["The Kid"]);
  assert.deepEqual(librariesOf(bin()), [{ id: "films", name: "FILMS" }, { id: "uhd", name: "UHD" }]);
});

test("selection: only the rows shown count, select all toggles them, totals add up", () => {
  const rows = bin();
  const [charade, general, kid] = rows;
  const selection = { [charade.key]: true, "/lib/.evey-trash/out of sight.mkv": true };
  assert.deepEqual(pickedOf(rows, selection), [charade]);
  assert.equal(sumOf(pickedOf(rows, selection), "bytes"), 10);
  assert.deepEqual(toggleAll([general, kid], selection), { [general.key]: true, [kid.key]: true }, "what the filter shows, nothing else");
  assert.deepEqual(toggleAll([charade], selection), {}, "all selected: select all lets them go");
  assert.deepEqual(toggleAll([], {}), {});
  assert.equal(sumOf(rows, "bytes"), 36);
  assert.equal(sumOf(sagas().map((saga) => sagaRow(saga)), "missing"), 5);
});

test("trashReport: a line per group, per copy still copying and per copy that stayed, and the way back", () => {
  const [metropolis, nosferatu] = twoGroups();
  const moves = [{ group: metropolis, targets: [metropolis.entries[1]] }, { group: nosferatu, targets: nosferatu.entries.slice(1) }];
  const report = trashReport(moves, {
    trashed: [{ id: "m-sd", trashedPath: "/t/m-sd.mkv" }, { id: "n-hd", trashedPath: "/t/n-hd.mkv", pending: true }],
    failed: [{ id: "n-sd", message: "permission denied" }],
  });
  assert.equal(report.kind, "trash");
  assert.deepEqual(report.done, [{ title: "Metropolis (2021)", count: 1, bytes: 7 }]);
  assert.deepEqual(report.pending, [{ id: "n-hd", title: "Nosferatu (2021) - n-hd.mkv", count: 1, bytes: 5 }]);
  assert.deepEqual(report.failed, [{ title: "Nosferatu (2021) - n-sd.mkv", reason: "permission denied" }]);
  assert.equal(report.freedBytes, 7);
  assert.deepEqual(report.undo, { type: "restore", paths: ["/t/m-sd.mkv", "/t/n-hd.mkv"] });

  const nothing = trashReport(moves, { trashed: [], failed: [{ id: "elsewhere", message: "gone" }] });
  assert.equal(nothing.undo, undefined, "nothing moved, nothing to undo");
  assert.deepEqual(nothing.failed, [{ title: "elsewhere", reason: "gone" }]);
  assert.ok(isEmptyReport(trashReport(moves, undefined)));
});

test("purge, restore and set-aside reports", () => {
  const purge = purgeReport({ purged: ["/t/a.mkv", "/t/b.mkv"], freedBytes: 12, failed: [{ trashedPath: "/t/c.mkv", message: "busy" }] });
  assert.deepEqual([purge.kind, purge.done, purge.failed, purge.freedBytes, purge.undo], ["purge", [{ title: "a.mkv" }, { title: "b.mkv" }], [{ title: "c.mkv", reason: "busy" }], 12, undefined]);

  const restore = restoreReport({ restored: [{ trashedPath: "/t/a.mkv", restoredPath: "/films/A (1920)/a.mkv" }], failed: [{ trashedPath: "/t/b.mkv", message: "exists" }] });
  assert.deepEqual([restore.kind, restore.done, restore.failed, restore.undo], ["restore", [{ title: "a.mkv" }], [{ title: "b.mkv", reason: "exists" }], undefined]);

  const aside = setAsideReport("ignore", [{ key: "saga:c1", title: "Fantômas Collection", missing: 3 }]);
  assert.deepEqual([aside.kind, aside.done, aside.undo], ["ignore", [{ title: "Fantômas Collection" }], { type: "setAside", keys: ["saga:c1"] }]);
  assert.ok(!isEmptyReport(aside));
});

test("requestReport names the films: requested, left out with the reason, refused with the message", () => {
  const films = [{ title: "Juve vs. Fantômas", tmdbId: 1 }, { title: "The False Magistrate", tmdbId: "2" }, { title: "The Murderous Corpse", tmdbId: 3 }];
  const report = requestReport(films, {
    requested: [{ type: "movie", tmdbId: 1, requestId: "r1" }],
    skipped: [{ type: "movie", tmdbId: 2, reason: "in_library" }],
    failed: [{ type: "movie", tmdbId: 3, message: "boom" }, { type: "movie", tmdbId: 99, message: "who" }],
    automations: 0,
  });
  assert.deepEqual(report.done, [{ title: "Juve vs. Fantômas" }]);
  assert.deepEqual(report.skipped, [{ title: "The False Magistrate", skip: "in_library" }]);
  assert.deepEqual(report.failed, [{ title: "The Murderous Corpse", reason: "boom" }, { title: "TMDB 99", reason: "who" }]);
  assert.equal(report.automations, 0);
});

test("a trashed file is named by the film or episode Evey recorded, else by its file", () => {
  const base = { trashedPath: "/l/.evey-trash/x/a.mkv", originalPath: "/l/x/a.mkv", size: 1 };
  assert.deepEqual([trashRow(base).title, trashRow(base).name], ["a.mkv", "a.mkv"]);
  const film = trashRow({ ...base, itemType: "movie", title: "Dune", year: 2021 });
  assert.equal(film.title, "Dune (2021)");
  assert.ok(film.search.includes("dune") && film.search.includes("a.mkv"), "found by its title and by its file");
  assert.equal(trashRow({ ...base, itemType: "episode", title: "Pilot", seriesTitle: "Dark", season: 1, episode: 2 }).title, "Dark - S01E02");
  assert.equal(trashRow({ ...base, itemType: "episode", seriesTitle: "Dark" }).title, "Dark");
});
