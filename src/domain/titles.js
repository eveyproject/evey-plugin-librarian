// Titles and file names, flattened so that two spellings of one work meet.

/**
 * Lowercase and without accents: what a filter typed by hand is compared
 * with.
 * @param {string} text
 * @returns {string}
 */
export function fold(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Flattens a title for comparison: folded, punctuation collapsed, leading
 * articles dropped (fr/en/de). "L'Été" and "Ete" must collide, that is the
 * point.
 * @param {string} title
 * @returns {string}
 */
export function normTitle(title) {
  return fold(title)
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/^(le|la|les|l|the|a|an|un|une|der|die|das) /, "")
    .replace(/ +/g, " ")
    .trim();
}

const ROMAN = new Map(
  ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii", "xiv", "xv"].map((r, i) => [r, i + 1]),
);

const NUMBERED = /^(.*?)(?: (?:part|partie|chapter|chapitre|episode|vol|volume))? (\d{1,2}|[ivx]{1,4})$/;

/**
 * Splits "Rocky III" / "Iron Man 2" / "Halloween part 4" into base and
 * number. An unnumbered title is number 1 of its own base: that is what lets
 * "Rocky II without Rocky" surface as a hole. Bounded at 15: past that, a
 * trailing number is more likely a year fragment than an episode.
 * @param {string} title
 * @returns {{base: string, num: number}}
 */
export function sagaKey(title) {
  const norm = normTitle(title);
  const m = NUMBERED.exec(norm);
  if (!m) return { base: norm, num: 1 };
  const raw = m[2];
  const num = /^\d+$/.test(raw) ? parseInt(raw, 10) : ROMAN.get(raw) || 0;
  if (num < 1 || num > 15) return { base: norm, num: 1 };
  return { base: m[1].trim(), num };
}

// Release and quality tags: noise in a file name, never what tells two films
// apart.
const NOISE = new Set(
  ("2160p 1080p 1080i 720p 576p 480p 4k uhd hd sd fhd bluray bdrip brrip bdremux remux web webrip webdl dl hdtv " +
    "dvdrip dvd dvdscr hdrip x264 x265 h264 h265 hevc avc xvid divx mpeg4 aac ac3 eac3 dts dtshd truehd atmos mp3 " +
    "flac hdr hdr10 dv dolby vision 10bit 8bit multi vff vfq vf vo vostfr truefrench french english subfrench " +
    "proper repack internal limited mkv avi mp4 m4v ts").split(" "),
);

// Editions: the same film, a different cut or format, never a spare copy.
const EDITIONS = new Map([
  ["3d", "3d"], ["imax", "imax"], ["extended", "extended"], ["unrated", "unrated"], ["uncut", "uncut"],
  ["remastered", "remastered"], ["theatrical", "theatrical"], ["directors", "directors"], ["director", "directors"],
]);

/**
 * The words of a file name that name the work, its edition set apart.
 * "Dune.2021.1080p.BluRay.x264-GROUP.mkv" gives {dune} and no edition;
 * "Edge of Tomorrow - 3D - 1080p.mkv" gives {edge, of, tomorrow} and "3d".
 * @param {string} path
 * @returns {{words: Set<string>, edition: string}}
 */
export function fileWords(path) {
  const base = String(path || "").split(/[\\/]/).pop().replace(/\.[a-z0-9]{2,4}$/i, "");
  const words = new Set();
  const editions = [];
  for (const word of normTitle(base).split(" ")) {
    if (!word || NOISE.has(word) || /^(19|20)\d\d$/.test(word)) continue;
    if (EDITIONS.has(word)) editions.push(EDITIONS.get(word));
    else words.add(word);
  }
  return { words, edition: editions.sort().join("+") };
}
