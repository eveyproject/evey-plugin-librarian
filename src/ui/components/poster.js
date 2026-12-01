// Posters. The host answers a data: URL (the sandbox loads no outside
// image); each is asked for only when its card comes near the screen, and
// the last ones read are kept, so a card that returns does not ask again.
import { add, h } from "../dom.js";
import { icon } from "./icons.js";

// A data: URL weighs tens of kilobytes: keep what a long scroll back needs,
// not a whole library.
const KEPT = 200;

/**
 * @param {(id: string) => Promise<string>} loadPoster
 * @returns {(id: string, name: string) => HTMLElement} a poster box, the named icon until the picture comes
 */
export function createPosters(loadPoster) {
  // Least recently used first: a Map keeps its insertion order.
  const cache = new Map();

  function read(id) {
    const known = cache.get(id);
    cache.delete(id);
    const answer = known || loadPoster(id).catch(() => "");
    cache.set(id, answer);
    if (cache.size > KEPT) cache.delete(cache.keys().next().value);
    return answer;
  }

  function paint(el) {
    read(el.getAttribute("data-id")).then((url) => {
      if (!url) return;
      el.style.backgroundImage = 'url("' + url + '")';
      el.replaceChildren();
    });
  }

  const near =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue;
              near.unobserve(entry.target);
              paint(entry.target);
            }
          },
          { rootMargin: "600px" },
        )
      : null;

  return function poster(id, name) {
    const el = add(h("div", "poster"), icon(name, "l"));
    el.setAttribute("aria-hidden", "true");
    if (!id) return el;
    el.setAttribute("data-id", id);
    if (near) near.observe(el);
    else paint(el);
    return el;
  };
}
