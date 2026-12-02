// The one module that knows window.evey. Views and actions talk to the host
// through the object built here, so a test hands them a fake. It is also the
// one place that reads what a refusal of the host means: every rejection
// leaves here with a code, and nobody else looks at a message.
import { readWatchables } from "./watchables.js";

/**
 * @typedef {Object} TrashResult
 * @property {{id: string, trashedPath?: string, pending?: boolean}[]} [trashed]
 *   pending: the file is still being copied to a trash on another disk
 * @property {{id?: string, message: string}[]} [failed]
 */

/**
 * @typedef {Object} RestoreResult
 * @property {{trashedPath: string, restoredPath?: string}[]} [restored]
 * @property {{trashedPath: string, message: string}[]} [failed]
 */

/**
 * What evey.media.trashed answers.
 * @typedef {Object} TrashListing
 * @property {import("../domain/types.js").TrashedFile[]} [items]
 * @property {number} [totalSize] bytes, companions included
 */

/**
 * @typedef {Object} PurgeResult
 * @property {string[]} [purged] the trashed paths deleted from the disk
 * @property {number} [freedBytes]
 * @property {{trashedPath: string, message: string}[]} [failed]
 */

/**
 * @typedef {Object} RequestResult
 * @property {{type: string, tmdbId: number, requestId: string}[]} [requested]
 * @property {{type: string, tmdbId: number, reason: "already_requested"|"in_library"|"unknown"}[]} [skipped]
 * @property {{type: string, tmdbId: number, message: string}[]} [failed]
 * @property {number} [automations] the automations that pass requests on;
 *   added up over the batches of one call, so only its being 0 tells something
 */

/**
 * What evey.media.mergeSeries answers: the episodes of one entry of a
 * series brought into another.
 * @typedef {Object} MergeResult
 * @property {{episodeId: string, season: number, episode: number, fromPath: string, toPath: string}[]} [moved]
 * @property {{episodeId: string, season: number, episode: number, fromPath: string, state: string}[]} [skipped]
 *   left where they were: state says why
 * @property {{episodeId: string, fromPath: string, message: string}[]} [failed]
 * @property {boolean} [sourceRemoved] the emptied entry left the library
 * @property {boolean} [rescan] the administrator started a scan of the
 *   library from Evey's window instead of merging
 */

/**
 * Why the host said no.
 * - cancelled: the administrator answered no in Evey's own confirmation
 * - cooldown: a confirmation was refused a moment ago, Evey will not open another yet
 * - busy: a confirmation is already open
 * - refused: Evey looked at what was asked and said why it cannot be done,
 *   in its own window: nothing more to tell the administrator
 * - denied: the call is not offered here (permission not granted, or a host
 *   that has no such window, like the mobile app)
 * - failed: anything else, in the host's words
 * @typedef {"cancelled"|"cooldown"|"busy"|"refused"|"denied"|"failed"} HostErrorCode
 */

/** @typedef {Error & {code: HostErrorCode}} HostError */
/** @typedef {ReturnType<typeof createBridge>} Bridge */

// The most a call takes. Each batch is one host confirmation.
const TRASH_BATCH = 200;
const PURGE_BATCH = 500;
const REQUEST_BATCH = 50;

// The host only speaks in messages: these are read here and nowhere else.
const MEANINGS = [
  ["cancelled", /^cancelled$/],
  ["cooldown", /confirmation was just refused/],
  ["busy", /confirmation is already open/],
  ["refused", / refused: /],
  ["denied", /not permitted/],
];

const messageOf = (err) => (err && err.message ? err.message : String(err));

/**
 * @param {*} err whatever the host threw or rejected with
 * @returns {HostError} the same error when it is one, with its code
 */
function coded(err) {
  const error = err instanceof Error ? err : new Error(messageOf(err));
  const meaning = MEANINGS.find(([, pattern]) => pattern.test(error.message));
  error.code = meaning ? meaning[0] : "failed";
  return error;
}

/**
 * @param {object} evey window.evey, or a fake of it
 */
export function createBridge(evey) {
  // "media.trash" -> the function and the object it is called on.
  function resolve(path) {
    const names = path.split(".");
    let owner = evey;
    for (const name of names.slice(0, -1)) owner = owner == null ? undefined : owner[name];
    const fn = owner == null ? undefined : owner[names[names.length - 1]];
    return { owner, fn };
  }

  // Every asynchronous call goes through here: a call that throws and a
  // call that rejects both come back as a rejected promise, with a code. A
  // call the host does not have is one it does not offer.
  async function call(path, ...args) {
    const { owner, fn } = resolve(path);
    if (typeof fn !== "function") throw coded(new Error(path + " is not permitted here"));
    try {
      return await fn.apply(owner, args);
    } catch (err) {
      throw coded(err);
    }
  }

  // Fire-and-forget calls: nothing to wait for, nothing to do when absent.
  function send(path, ...args) {
    const { owner, fn } = resolve(path);
    if (typeof fn === "function") fn.apply(owner, args);
  }

  // Adds one batch's answer to the others: lists follow each other, sizes
  // add up.
  function merge(total, answer) {
    for (const [key, value] of Object.entries(answer || {})) {
      if (Array.isArray(value)) total[key] = (total[key] || []).concat(value);
      else if (typeof value === "number") total[key] = (total[key] || 0) + value;
    }
    return total;
  }

  // One call per batch, in order, answered as one. argsOf: what a batch is
  // called with besides its items. A batch that is refused
  // or fails after others went through does not hide their work: the
  // answer holds what was done, and what a failure left behind as failed.
  // A "no" leaves nothing behind as failed: it is an answer, not an error.
  async function inBatches(path, items, size, failedOf, argsOf = () => []) {
    const total = {};
    for (let from = 0; from < items.length; from += size) {
      try {
        const batch = items.slice(from, from + size);
        merge(total, await call(path, batch, ...argsOf(batch)));
      } catch (err) {
        if (from === 0) throw err;
        if (err.code !== "cancelled") merge(total, { failed: items.slice(from).map((item) => failedOf(item, err.message)) });
        break;
      }
    }
    return total;
  }

  /** @param {(init: {locale?: string}) => void} callback */
  function onInit(callback) {
    send("onInit", callback);
  }

  /** @returns {Promise<import("../domain/types.js").MediaItem[]>} every film and series */
  function listWatchables(libraryId) {
    return readWatchables((opts) => call("media.list", opts), libraryId);
  }

  /** @returns {Promise<import("../domain/types.js").Gaps>} */
  function gaps() {
    return call("media.gaps");
  }

  /**
   * Asks Evey to move items to the library trash. Evey shows its own
   * confirmation first.
   * @param {string[]} ids
   * @param {{reason?: "duplicate"|"duplicate_episode"|"manual", kept?: Record<string, string>}} [why]
   *   kept: by the id of a trashed item, the id of the copy kept instead
   * @returns {Promise<TrashResult>}
   */
  function trash(ids, why = {}) {
    // Each batch says why with the kept copies of its own items only.
    const argsOf = (batch) => {
      const kept = Object.fromEntries(batch.filter((id) => why.kept && why.kept[id]).map((id) => [id, why.kept[id]]));
      const options = { ...(why.reason ? { reason: why.reason } : {}), ...(Object.keys(kept).length ? { kept } : {}) };
      return Object.keys(options).length ? [options] : [];
    };
    return inBatches("media.trash", ids, TRASH_BATCH, (id, message) => ({ id, message }), argsOf);
  }

  /**
   * @param {string[]} paths where the files sit in the trash
   * @returns {Promise<RestoreResult>}
   */
  function restore(paths) {
    return inBatches("media.restore", paths, TRASH_BATCH, (trashedPath, message) => ({ trashedPath, message }));
  }

  /** @returns {Promise<TrashListing>} what the library trash folders hold */
  function trashed() {
    return call("media.trashed");
  }

  /**
   * Asks Evey to delete trashed files from the disk for good. Evey shows
   * its own confirmation first.
   * @param {string[] | {all: true}} target trashed paths, or everything
   * @returns {Promise<PurgeResult>}
   */
  function purge(target) {
    if (!Array.isArray(target)) return call("media.purge", { all: true });
    return inBatches("media.purge", target, PURGE_BATCH, (trashedPath, message) => ({ trashedPath, message }));
  }

  /**
   * Asks Evey to request missing films. Evey shows its own confirmation
   * first.
   * @param {{type: "movie", tmdbId: number}[]} items
   * @returns {Promise<RequestResult>}
   */
  function request(items) {
    return inBatches("media.request", items, REQUEST_BATCH, (item, message) => ({ ...item, message }));
  }

  /**
   * Asks Evey to bring the episodes of one entry of a series into another
   * entry of the same series. Evey shows its own confirmation first.
   * @param {string} from id of the entry that is emptied
   * @param {string} into id of the entry that receives
   * @returns {Promise<MergeResult>}
   */
  function mergeSeries(from, into) {
    return call("media.mergeSeries", { from, into });
  }

  /**
   * A poster, by what it is of: "trash:<trashed path>" for a trashed file,
   * "catalog:<url>" for a film that is not in the library, else the id of
   * an item of the library.
   * @param {string} key
   * @returns {Promise<string>} a data: URL, the sandbox loads no outside image
   */
  function poster(key) {
    if (key.startsWith("trash:")) return call("media.trashedPoster", key.slice(6));
    if (key.startsWith("catalog:")) return call("media.catalogPoster", key.slice(8));
    return call("media.poster", key);
  }

  /** @returns {Promise<string>} the stored text, empty when never set */
  function getPref(key) {
    return call("prefs.get", key).then((res) => (res && res.value) || "");
  }

  /** @returns {Promise<void>} */
  function setPref(key, value) {
    return call("prefs.set", key, value);
  }

  function navigate(path) {
    send("navigate", path);
  }

  function openExternal(url) {
    send("openExternal", url);
  }

  /** @param {"success"|"info"|"error"} kind */
  function toast(kind, message) {
    send("toast", kind, message);
  }

  /** Tells the host how tall the frame must be. */
  function resize(height) {
    send("resize", height);
  }

  return {
    onInit, listWatchables, gaps, trash, restore, trashed, purge, request, mergeSeries,
    poster, getPref, setPref, navigate, openExternal, toast, resize,
  };
}
