// Times the built page on large libraries, in jsdom: `npm run perf`. It
// prints one line of figures per size and asserts nothing: timings belong
// to the machine, the tests hold what must not regress (rows drawn a screen
// at a time, cards reused, posters asked for only when drawn).
import { JSDOM } from "jsdom";

import { copy, createFakeEvey } from "../tests/helpers/fake-evey.mjs";
import { built, until } from "../tests/helpers/page.mjs";

const GB = 1024 ** 3;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

for (const groups of [500, 2000]) {
  const items = [];
  for (let i = 0; i < groups; i++) {
    const title = "Film number " + i;
    items.push(copy("g" + i + "-4k", title, 2000, "/library/films/" + title + " (2000) 2160p.mkv", 2160, (20 + (i % 40)) * GB));
    items.push(copy("g" + i + "-hd", title, 2000, "/library/films/" + title + " (2000) 1080p.mkv", 1080, (5 + (i % 9)) * GB));
  }
  const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { runScripts: "outside-only", pretendToBeVisual: true });
  const evey = createFakeEvey({ items });
  dom.window.evey = evey;
  const doc = dom.window.document;
  const time = (work) => {
    const from = performance.now();
    work();
    return Number((performance.now() - from).toFixed(1));
  };

  const started = performance.now();
  dom.window.eval(built());
  await until(() => doc.querySelector(".card:not([aria-hidden])"), "the list");
  const firstRender = Math.round(performance.now() - started);
  await wait(50);

  const input = doc.querySelector(".tools input");
  const key = (text) => time(() => {
    input.value = text;
    input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  });
  const figures = {
    groups,
    cardsDrawn: doc.querySelectorAll(".card").length,
    loadAndFirstRenderMs: firstRender,
    posterCalls: evey.callsTo("media.poster").length,
    keystrokeSameRowsMs: [key("f"), key("fi"), key("fil")],
    keystrokeNarrowingMs: [key("film number 1"), key("film number 19")],
    keystrokeClearMs: key(""),
    tickOneBoxMs: time(() => doc.querySelector(".card .ck").click()),
    selectAllMs: time(() => doc.querySelector(".selbar .ck").click()),
    selected: doc.querySelector(".selbar .cnt").textContent,
    keepThisOneMs: time(() => [...doc.querySelectorAll(".copy .btn")].find((button) => button.textContent.includes("Keep this one")).click()),
    sortChangeMs: time(() => {
      const order = doc.querySelector(".by-order select");
      order.value = "title";
      order.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    }),
    showMoreMs: time(() => doc.querySelector("button.more").click()),
    heapMB: Math.round(process.memoryUsage().heapUsed / 1e6),
  };
  console.log(JSON.stringify(figures));
  dom.window.close();
}
