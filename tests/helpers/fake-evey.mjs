// A fake of window.evey: the host bridge, in memory, recording every call.
// The store tests and the bundle smoke test share it.

const MOVIE = "MEDIA_ITEM_TYPE_MOVIE";
const SERIES = "MEDIA_ITEM_TYPE_SERIES";

export const film = (id, title, year, extra = {}) => ({ id, title, year, type: MOVIE, ...extra });
export const show = (id, title, year, extra = {}) => ({ id, title, year, type: SERIES, ...extra });

/** A film with a file, as an administrator sees it. */
export function copy(id, title, year, filePath, height, fileSize, extra = {}) {
  return film(id, title, year, {
    filePath,
    fileSize: String(fileSize),
    quality: { height, width: Math.round((height * 16) / 9), videoCodec: "hevc", bitrate: height * 5000, audioCodec: "eac3", audioChannels: 6, durationMs: "7200000" },
    ...extra,
  });
}

/** A file in the trash, as evey.media.trashed lists it. */
export function trashedFile(name, { library = "Films", size = 1e9, companions = 0, trashedAt = "2001-01-01T00:00:00Z" } = {}) {
  return {
    trashedPath: "/library/.evey-trash/" + name,
    originalPath: "/library/films/" + name,
    libraryId: library.toLowerCase(),
    libraryName: library,
    size,
    companions,
    companionsSize: companions * 1000,
    trashedAt,
  };
}

/**
 * @param {Object} [opts]
 * @param {object[]} [opts.items] the library
 * @param {object[]} [opts.trash] what the trash holds at start, see trashedFile
 * @param {object|Error} [opts.gaps] what media.gaps answers, or rejects with
 * @param {string} [opts.locale]
 * @param {Record<string, string>} [opts.prefs]
 * @param {string[]} [opts.pendingIds] ids whose trash is a background copy: they stay listed
 * @param {string[]} [opts.without] dotted names of calls this host lacks
 */
export function createFakeEvey({ items = [], trash = [], gaps = { series: [], sagas: [] }, locale = "en", prefs = {}, pendingIds = [], without = [] } = {}) {
  const calls = [];
  const record = (name, ...args) => calls.push({ name, args });
  let running = 0;
  let library = items.slice();
  const store = { ...prefs };
  const trashedPaths = new Map();
  let bin = trash.slice();

  // The answer set aside for the next call of one kind, or null.
  function taken(slot) {
    const answer = evey[slot];
    evey[slot] = null;
    if (answer instanceof Error) throw answer;
    return answer;
  }

  const evey = {
    calls,
    /** The calls made under one name, as argument lists. */
    callsTo: (name) => calls.filter((c) => c.name === name).map((c) => c.args),
    /** How many calls are waiting for their answer: a test waits for none. */
    inFlight: () => running,
    /** What the fake library holds now. */
    library: () => library.slice(),
    /** What the fake trash holds now. */
    bin: () => bin.slice(),
    /** An answer to give once, instead of doing the work: a result, or an Error to reject with. */
    nextTrash: null,
    nextPurge: null,
    nextRequest: null,
    nextMerge: null,

    onInit(callback) {
      record("onInit");
      callback({ locale });
    },
    resize: (height) => record("resize", height),
    toast: (kind, message) => record("toast", kind, message),
    navigate: (path) => record("navigate", path),
    openExternal: (url) => record("openExternal", url),
    prefs: {
      async get(key) {
        record("prefs.get", key);
        return { value: store[key] };
      },
      async set(key, value) {
        record("prefs.set", key, value);
        store[key] = value;
      },
    },
    media: {
      async list(opts) {
        record("media.list", opts);
        const pool = library.filter((item) => item.type === opts.type);
        const from = (opts.page - 1) * opts.pageSize;
        return { items: pool.slice(from, from + opts.pageSize), total: String(pool.length) };
      },
      async gaps() {
        record("media.gaps");
        if (gaps instanceof Error) throw gaps;
        // A new answer each time, as over the wire.
        return structuredClone(gaps);
      },
      async poster(id) {
        record("media.poster", id);
        return "data:image/png;base64,AAAA";
      },
      async trashedPoster(path) {
        record("media.trashedPoster", path);
        return "data:image/png;base64,BBBB";
      },
      async catalogPoster(url) {
        record("media.catalogPoster", url);
        return "data:image/png;base64,CCCC";
      },
      async trash(ids, why) {
        record("media.trash", ids);
        // Why they go, apart: the tests of what is sent read the ids alone.
        if (why) record("media.trash.why", why);
        const answer = taken("nextTrash");
        if (answer) return answer;
        const trashed = ids.map((id) => {
          const item = library.find((one) => one.id === id);
          const name = String(item.filePath).split("/").pop();
          const trashedPath = "/library/.evey-trash/" + name;
          trashedPaths.set(trashedPath, item);
          if (pendingIds.includes(id)) return { id, trashedPath, pending: true };
          bin.push(trashedFile(name, { size: Number(item.fileSize) }));
          return { id, trashedPath };
        });
        library = library.filter((item) => !ids.includes(item.id) || pendingIds.includes(item.id));
        return { trashed, failed: [] };
      },
      async mergeSeries(pair) {
        record("media.mergeSeries", pair);
        const answer = taken("nextMerge");
        if (answer) return answer;
        const source = library.find((item) => item.id === pair.from);
        const target = library.find((item) => item.id === pair.into);
        const moved = [];
        for (let n = 1; n <= Number(source.series.episodes); n++) {
          const name = "/S01/" + source.title + " S01E" + String(n).padStart(2, "0") + ".mkv";
          moved.push({ episodeId: source.id + "-e" + n, season: 1, episode: n, fromPath: source.series.folder + name, toPath: target.series.folder + name });
        }
        target.series = { ...target.series, episodes: Number(target.series.episodes) + moved.length };
        library = library.filter((item) => item !== source);
        return { moved, skipped: [], failed: [], sourceRemoved: true };
      },
      async restore(paths) {
        record("media.restore", paths);
        for (const path of paths) if (trashedPaths.has(path)) library.push(trashedPaths.get(path));
        bin = bin.filter((file) => !paths.includes(file.trashedPath));
        return { restored: paths.map((trashedPath) => ({ trashedPath, restoredPath: trashedPath.replace("/.evey-trash/", "/films/") })), failed: [] };
      },
      async trashed() {
        record("media.trashed");
        return { items: bin.slice(), totalSize: bin.reduce((bytes, file) => bytes + file.size + file.companionsSize, 0) };
      },
      async purge(target) {
        record("media.purge", target);
        const answer = taken("nextPurge");
        if (answer) return answer;
        const gone = bin.filter((file) => !Array.isArray(target) || target.includes(file.trashedPath));
        bin = bin.filter((file) => !gone.includes(file));
        return { purged: gone.map((file) => file.trashedPath), freedBytes: gone.reduce((bytes, file) => bytes + file.size + file.companionsSize, 0), failed: [] };
      },
      async request(asked) {
        record("media.request", asked);
        const answer = taken("nextRequest");
        if (answer) return answer;
        for (const saga of (gaps && gaps.sagas) || []) {
          for (const film of saga.missing || []) if (asked.some((one) => one.tmdbId === Number(film.tmdbId))) film.requestStatus = "pending";
        }
        return { requested: asked.map((one) => ({ ...one, requestId: "request-" + one.tmdbId })), skipped: [], failed: [], automations: 1 };
      },
    },
  };

  // Counts the calls from the moment they are made to the moment they
  // answer, whatever a test replaced them with meanwhile.
  for (const owner of [evey.prefs, evey.media]) {
    for (const name of Object.keys(owner)) {
      let fn = owner[name];
      Object.defineProperty(owner, name, {
        configurable: true,
        enumerable: true,
        get: () => {
          const current = fn;
          return (...args) => {
            running++;
            return Promise.resolve().then(() => current(...args)).finally(() => running--);
          };
        },
        set: (next) => { fn = next; },
      });
    }
  }

  for (const path of without) {
    const names = path.split(".");
    let owner = evey;
    for (const name of names.slice(0, -1)) owner = owner[name];
    delete owner[names[names.length - 1]];
  }
  return evey;
}

/** A library with something on each tab. */
export function sampleLibrary() {
  return {
    items: [
      copy("dune-4k", "Dune", 2021, "/library/films/Dune (2021) - 2160p.mkv", 2160, 60e9, { tmdbId: 438631, imdbId: "tt1160419", quality: { height: 2160, width: 3840, videoCodec: "hevc", hdrType: "HDR10", bitDepth: 10, bitrate: 25e6, audioCodec: "eac3", audioChannels: 6, durationMs: "9330000" } }),
      copy("dune-hd", "Dune", 2021, "/library/dl/Dune.2021.1080p.BluRay.x264-GROUP.mkv", 1080, 12e9, { quality: { height: 1080, width: 1920, videoCodec: "h264", bitrate: 9e6, audioCodec: "ac3", audioChannels: 2, durationMs: "9310000" } }),
      copy("dune-sd", "Dune", 2021, "/library/films/dune 720p.mkv", 720, 4e9, { quality: { height: 720, width: 1280, videoCodec: "h264", bitrate: 4e6, durationMs: "9330000" } }),
      copy("alien-a", "Alien", 1979, "/library/films/Alien.mkv", 1080, 8e9),
      copy("alien-b", "Alien", 1979, "/library/films/Alien 720p.mkv", 720, 3e9),
      film("heat-a", "Heat", 1995),
      film("heat-b", "Heat", 1995),
      film("rocky-2", "Rocky II", 1979),
      film("rocky-3", "Rocky III", 1982),
      { ...show("dark-a", "Dark", 2017), series: { folder: "/library/series/Dark", seasons: 1, episodes: 2, size: String(3 * 1024 ** 3) } },
      { ...show("dark-b", "Dark", 2017), series: { folder: "/library/series/Dark (2017)", seasons: 2, episodes: 14, size: String(20 * 1024 ** 3) } },
      film("solo", "Arrival", 2016),
    ],
    gaps: {
      series: [
        {
          seriesId: "dark-a", title: "Dark", year: 2017, tmdbId: 70523, imdbId: "tt5753856", fromCatalog: true,
          seasons: [
            { season: 2, episodes: [{ episode: 1, title: "Beginnings and Endings", airDate: "2019-06-21" }, { episode: 2, title: "Dark Matter", airDate: "2019-06-21" }, { episode: 3, title: "Ghosts" }, { episode: 5 }] },
            { season: 3, whole: true, episodes: [] },
          ],
        },
        { seriesId: "numbered", title: "Home Videos", fromCatalog: false, seasons: [{ season: 1, episodes: [{ episode: 4 }] }] },
      ],
      sagas: [
        { collectionId: "c-alien", name: "Alien Collection", tmdbId: 8091, owned: 1, missing: [{ title: "Aliens", releaseDate: "1986-07-18", tmdbId: 679 }, { title: "Alien 3" }] },
        {
          collectionId: "c-mabuse", name: "Dr. Mabuse Collection", tmdbId: 9001, owned: 1,
          missing: [
            { title: "The Testament of Dr. Mabuse", releaseDate: "1933-04-21", tmdbId: 12206, requestStatus: "pending" },
            { title: "The Thousand Eyes of Dr. Mabuse", releaseDate: "1960-09-14", tmdbId: 5741, requestStatus: "none" },
          ],
        },
      ],
    },
    trash: [
      trashedFile("Charade (1963) - 1080p.mkv", { size: 9e9, companions: 3, trashedAt: "2001-01-03T00:00:00Z" }),
      trashedFile("The General (1926) - 2160p.mkv", { library: "Films 4K", size: 24e9, companions: 1, trashedAt: "2001-01-05T00:00:00Z" }),
      trashedFile("The Kid (1921) - 720p.mkv", { size: 2e9, trashedAt: "2001-01-01T00:00:00Z" }),
    ],
  };
}
