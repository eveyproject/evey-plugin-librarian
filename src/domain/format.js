// Small text formats shared by the views and the messages.

/**
 * "4.2 GB"; empty for nothing. One decimal from the gigabyte up.
 * @param {number|string} bytes
 * @param {string[]} units byte, kilo, mega, giga and tera, in the reader's language
 * @param {string} [decimal] the reader's decimal mark
 * @returns {string}
 */
export function formatSize(bytes, units, decimal = ".") {
  let n = Number(bytes) || 0;
  if (n <= 0) return "";
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return (i >= 3 ? n.toFixed(1).replace(".", decimal) : Math.round(n)) + " " + units[i];
}

/**
 * 1,2,3,5,7,8 becomes "1-3, 5, 7-8".
 * @param {number[]} nums sorted
 * @returns {string}
 */
export function ranges(nums) {
  const out = [];
  let i = 0;
  while (i < nums.length) {
    const first = nums[i];
    let last = first;
    while (i + 1 < nums.length && nums[i + 1] === last + 1) {
      i++;
      last = nums[i];
    }
    out.push(first === last ? String(first) : first + "-" + last);
    i++;
  }
  return out.join(", ");
}

/**
 * @param {string} [date] YYYY-MM-DD
 * @returns {string} the year, or empty
 */
export function yearOf(date) {
  return date ? String(date).slice(0, 4) : "";
}

/**
 * @param {number} episode
 * @returns {string} "E05"
 */
export function episodeCode(episode) {
  return "E" + (episode < 10 ? "0" : "") + episode;
}

/**
 * @param {number|string} season
 * @param {number|string} episode
 * @returns {string} "S02E08", "" when Evey gave no episode number
 */
export function episodeTag(season, episode) {
  const pad = (n) => String(Number(n) || 0).padStart(2, "0");
  return Number(episode) > 0 && Number(season) >= 0 ? "S" + pad(season) + "E" + pad(episode) : "";
}

/**
 * A path cut before its file name, so a view can truncate the folder and
 * keep the name, the part that tells two copies apart.
 * @param {string} [path]
 * @returns {{dir: string, file: string}} dir keeps its trailing separator
 */
export function splitPath(path) {
  const text = String(path || "");
  const cut = Math.max(text.lastIndexOf("/"), text.lastIndexOf("\\")) + 1;
  return { dir: text.slice(0, cut), file: text.slice(cut) };
}

// Seconds in each unit, largest first.
const AGES = [["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60]];

/**
 * How long ago a moment was, in the largest unit that fits: the words are
 * the reader's language's to find.
 * @param {string} [moment] RFC 3339
 * @param {number} now milliseconds since the epoch
 * @returns {{count: number, unit: string}|null} null when the moment is not a date;
 *   a moment ahead of the clock counts as now
 */
export function ageOf(moment, now) {
  const then = Date.parse(String(moment || ""));
  if (isNaN(then)) return null;
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  const [unit, size] = AGES.find(([, length]) => seconds >= length) || ["second", Infinity];
  return { count: Math.floor(seconds / size), unit };
}
