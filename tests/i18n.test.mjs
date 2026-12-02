// The catalogs: same keys in every language, and every key the sources ask
// for exists.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { CATALOGS, createI18n } from "../src/i18n/index.js";

const src = join(dirname(fileURLToPath(import.meta.url)), "../src");

function sources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "i18n" ? [] : sources(path);
    return entry.name.endsWith(".js") ? [path] : [];
  });
}

test("fr and en hold the same keys, each of the same kind and arity", () => {
  const { en, fr } = CATALOGS;
  assert.deepEqual(Object.keys(fr).sort(), Object.keys(en).sort());
  for (const key of Object.keys(en)) {
    assert.equal(typeof fr[key], typeof en[key], key);
    if (typeof en[key] === "function") assert.equal(fr[key].length, en[key].length, key + " takes the same arguments");
  }
  assert.equal(fr.units.length, en.units.length);
});

test("no message carries a long dash, in either language", () => {
  const dashes = new RegExp("[" + String.fromCharCode(0x2013, 0x2014) + "]");
  for (const [lang, catalog] of Object.entries(CATALOGS)) {
    for (const [key, message] of Object.entries(catalog)) {
      // [2] counts as a number and as a list: every message function takes it.
      const text = typeof message === "function" ? message([2], "x", "y") : String(message);
      assert.ok(!dashes.test(text), lang + "." + key);
    }
  }
});

test("every key the sources ask for exists, and every key is asked for", () => {
  const text = sources(src).map((file) => readFileSync(file, "utf8")).join("\n");
  const asked = new Set([...text.matchAll(/\bt\("([A-Za-z]+)"/g)].map((m) => m[1]));
  for (const key of ["units", "decimal"]) asked.add(key); // read by createI18n itself
  const known = new Set(Object.keys(CATALOGS.en));
  assert.deepEqual([...asked].filter((key) => !known.has(key)), [], "asked for, missing from the catalogs");
  assert.deepEqual([...known].filter((key) => !asked.has(key)), [], "in the catalogs, never asked for");
});

test("t follows the locale, calls message functions and falls back to English", () => {
  assert.equal(createI18n("fr-FR").t("open"), "Ouvrir");
  assert.equal(createI18n("fr").t("keepBest", 1), "Garder la meilleure, l'autre à la corbeille");
  assert.equal(createI18n("en").t("keepBest", 2), "Keep the best, trash the 2 others");
  const de = createI18n("de-DE");
  assert.equal(de.t("open"), "Open");
  assert.equal(de.lang, "de", "dates still follow the reader's language");
  assert.equal(createI18n("constructor").t("open"), "Open");
});

test("English counts zero in the plural, French in the singular", () => {
  const { en, fr } = CATALOGS;
  assert.deepEqual([en.filmsMissing(0), en.episodesMissing(0), en.reportTrash(0), en.filesSum(0, "")], ["0 films missing", "0 episodes missing", "0 files moved to the trash", "0 files"]);
  assert.deepEqual([en.filmsMissing(1), en.filmsMissing(2), en.copies(1), en.owned(1, 1)], ["1 film missing", "2 films missing", "1 copy", "1 of 1 film owned"]);
  assert.deepEqual([fr.filmsMissing(0), fr.filmsMissing(1), fr.filmsMissing(2)], ["0 film manquant", "1 film manquant", "2 films manquants"]);
});

test("\"selected\" agrees in French with what the tab lists", () => {
  const { fr } = CATALOGS;
  assert.deepEqual([fr.selectedGroups(2), fr.selectedSagas(2), fr.selectedSeries(2), fr.selectedFiles(2)], ["2 sélectionnés", "2 sélectionnées", "2 sélectionnées", "2 sélectionnés"]);
  assert.deepEqual([fr.selectedSagas(1), fr.selectedFiles(1)], ["1 sélectionnée", "1 sélectionné"]);
});

test("sizes, bitrates, dates and ages are written as the reader's language writes them", () => {
  const fr = createI18n("fr-FR");
  const en = createI18n(undefined);
  const quality = { videoCodec: "hevc", bitrate: 18.2e6 };
  assert.deepEqual([en.size(1.5 * 1024 ** 3), fr.size(1.5 * 1024 ** 3), fr.size(0)], ["1.5 GB", "1,5 Go", ""]);
  assert.deepEqual([en.quality(quality), fr.quality(quality)], ["HEVC · 18.2 Mb/s", "HEVC · 18,2 Mb/s"], "one decimal mark per locale");
  const now = Date.parse("2001-01-10T12:00:00Z");
  assert.deepEqual([en.ago("2001-01-09T10:00:00Z", now), fr.ago("2001-01-07T12:00:00Z", now), en.ago("2001-01-10T11:59:50Z", now), en.ago("soon", now)], ["yesterday", "il y a 3 jours", "now", ""]);
  assert.equal(en.date("1986-07-18"), "Jul 18, 1986");
  assert.deepEqual([en.date(undefined), en.date("someday")], ["", "someday"]);
});
