// Reading and ranking the quality of a copy.

/** @typedef {import("./types.js").MediaItem} MediaItem */
/** @typedef {import("./types.js").Quality} Quality */

/**
 * The resolution class of a copy, from its height or, for a cropped
 * picture, its width.
 * @param {Quality} [quality]
 * @returns {"4k"|"1080p"|"720p"|"sd"|"unknown"}
 */
export function resolutionTier(quality) {
  const height = Number(quality && quality.height) || 0;
  const width = Number(quality && quality.width) || 0;
  if (height >= 1600 || width >= 3200) return "4k";
  if (height >= 900 || width >= 1800) return "1080p";
  if (height >= 600 || width >= 1200) return "720p";
  if (height > 0) return "sd";
  return "unknown";
}

function channelLayout(channels) {
  if (channels >= 6) return channels - 1 + ".1";
  if (channels === 2) return "2.0";
  return channels ? channels + ".0" : "";
}

/**
 * "HEVC HDR10 10-bit · 25.0 Mb/s · EAC3 5.1"; withHeight puts "2160p" in
 * front, for the places where no badge says it.
 * @param {Quality} [quality]
 * @param {boolean} [withHeight]
 * @param {string} [decimal] the reader's decimal mark
 * @returns {string}
 */
export function qualityLine(quality, withHeight, decimal = ".") {
  if (!quality) return "";
  const parts = [];
  const video = [];
  if (withHeight && quality.height) video.push(quality.height + "p");
  if (quality.videoCodec) video.push(String(quality.videoCodec).toUpperCase());
  if (quality.hdrType) video.push(quality.hdrType);
  if (Number(quality.bitDepth) > 8) video.push(quality.bitDepth + "-bit");
  if (video.length) parts.push(video.join(" "));
  const bitrate = Number(quality.bitrate) || 0;
  if (bitrate > 0) parts.push((bitrate / 1e6).toFixed(1).replace(".", decimal) + " Mb/s");
  if (quality.audioCodec) {
    const layout = channelLayout(Number(quality.audioChannels) || 0);
    parts.push((String(quality.audioCodec).toUpperCase() + " " + layout).trim());
  }
  return parts.join(" · ");
}

// Resolution first, then HDR, bit depth, bitrate and size. A copy without
// quality data ranks last.
function qualityScore(item) {
  const q = item.quality || {};
  return [Number(q.height) || 0, q.hdrType ? 1 : 0, Number(q.bitDepth) || 0, Number(q.bitrate) || 0, Number(item.fileSize) || 0];
}

/**
 * Whether copy `a` is strictly better than copy `b`.
 * @param {MediaItem} a
 * @param {MediaItem} b
 * @returns {boolean}
 */
export function better(a, b) {
  const x = qualityScore(a);
  const y = qualityScore(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

/**
 * The best copy of a list, the first one on a tie; null for an empty list.
 * @param {MediaItem[]} items
 * @returns {MediaItem|null}
 */
export function bestOf(items) {
  let best = null;
  for (const item of items) if (!best || better(item, best)) best = item;
  return best;
}
