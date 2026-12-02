// The built bundle in a jsdom frame, with a fake host: what the bundle
// tests and the perf script drive.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

import { createFakeEvey } from "./fake-evey.mjs";

export const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
export const built = () => readFileSync(join(root, "dist/admin.js"), "utf8");

const turn = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Waits for a condition, a turn of the event loop at a time.
 * @param {() => any} condition
 * @param {string} [what] said when it never comes
 */
export async function until(condition, what = "the condition") {
  for (let turns = 0; turns < 2000; turns++) {
    if (condition()) return;
    await turn();
  }
  assert.fail("waited in vain for " + what);
}

/**
 * @param {object} [opts] see createFakeEvey
 * @param {(evey: object) => void} [tweak] changes the fake host before the page starts
 */
export async function mount(opts, tweak = () => {}) {
  const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { runScripts: "outside-only", pretendToBeVisual: true });
  const evey = createFakeEvey(opts);
  tweak(evey);
  dom.window.evey = evey;
  dom.window.eval(built());
  const doc = dom.window.document;

  // The page is at rest when the host has answered everything it was asked
  // and the answers had a turn to be drawn.
  const settle = async () => {
    await turn();
    await until(() => evey.inFlight() === 0, "the host to have answered");
    await turn();
  };
  await settle();

  const all = (selector) => [...doc.querySelectorAll(selector)];
  const byText = (selector, text) => all(selector).find((el) => el.textContent.includes(text));
  const click = async (selector, text = "") => {
    const el = byText(selector, text);
    assert.ok(el, `no ${selector} with "${text}"`);
    el.click();
    await settle();
  };
  const fire = async (el, type, init = {}) => {
    el.dispatchEvent(new dom.window[init.key ? "KeyboardEvent" : "Event"](type, { bubbles: true, ...init }));
    await settle();
  };
  const type = async (text) => {
    const input = doc.querySelector(".tools input");
    input.value = text;
    await fire(input, "input");
  };
  const choose = async (selector, value) => {
    const select = doc.querySelector(selector);
    select.value = value;
    await fire(select, "change");
  };
  return {
    dom, doc, evey, all, byText, click, fire, type, choose, settle,
    tab: (label) => click("button.tab", label),
    tick: async (el) => { el.click(); await settle(); },
    titles: () => all(".card .ttl").map((el) => el.firstChild.textContent),
    report: () => doc.querySelector(".report"),
    // Arguments built inside the frame belong to its realm: copied out,
    // they compare with this one's arrays.
    calls: (name) => JSON.parse(JSON.stringify(evey.callsTo(name))),
  };
}
