// The shapes the layers pass to each other. Types only: nothing here runs.

/**
 * What Evey says of a file's streams. Numbers may come as strings.
 * @typedef {Object} Quality
 * @property {number|string} [width]
 * @property {number|string} [height]
 * @property {string} [videoCodec]
 * @property {string} [hdrType]
 * @property {number|string} [bitDepth]
 * @property {number|string} [bitrate] bits per second
 * @property {string} [audioCodec]
 * @property {number|string} [audioChannels]
 * @property {number|string} [durationMs]
 */

/**
 * A film or a series, as evey.media.list returns it. filePath, fileSize and
 * quality come only to an administrator, with the media.files permission.
 * @typedef {Object} MediaItem
 * @property {string} id
 * @property {string} title
 * @property {string} type "MEDIA_ITEM_TYPE_MOVIE" or "MEDIA_ITEM_TYPE_SERIES"
 * @property {number} [year]
 * @property {string} [filePath]
 * @property {number|string} [fileSize] bytes
 * @property {Quality} [quality]
 * @property {number|string} [tmdbId]
 * @property {string} [imdbId]
 * @property {SeriesFiles} [series] a series only: where it lives and how much of it there is
 */

/**
 * @typedef {Object} SeriesFiles
 * @property {string} folder the deepest folder that holds every episode
 * @property {number} seasons
 * @property {number} episodes
 * @property {number} size bytes
 */

/**
 * Copies of one film or series.
 * @typedef {Object} DuplicateGroup
 * @property {string} title
 * @property {MediaItem[]} entries same title, same year: another year is another film
 */

/**
 * What to keep and what to offer to the trash in a duplicate group.
 * @typedef {Object} Plan
 * @property {Set<string>} best ids of the copies to keep, one per year: the
 *   best one, or the one the administrator chose
 * @property {MediaItem[]} spares the other copies that have a file
 */

/**
 * A saga read from the numbers in the titles, with numbers missing.
 * @typedef {Object} SagaHole
 * @property {string} base normalised title without its number
 * @property {number[]} have
 * @property {number[]} missing
 * @property {MediaItem} sample one film of the saga, for the card
 */

/**
 * @typedef {Object} MissingEpisode
 * @property {number} episode
 * @property {string} [title]
 * @property {string} [airDate] YYYY-MM-DD
 */

/**
 * @typedef {Object} SeasonGap
 * @property {number} season
 * @property {boolean} [whole] the whole season is missing
 * @property {MissingEpisode[]} [episodes]
 */

/**
 * @typedef {Object} SeriesGap
 * @property {string} seriesId
 * @property {string} title
 * @property {number} [year]
 * @property {number|string} [tmdbId]
 * @property {string} [imdbId]
 * @property {boolean} [fromCatalog] worked out from TMDB, not from numbering
 * @property {SeasonGap[]} [seasons]
 */

/**
 * A released film a saga lacks.
 * @typedef {Object} MissingFilm
 * @property {string} title
 * @property {string} [releaseDate] YYYY-MM-DD
 * @property {number|string} [tmdbId]
 * @property {string} [posterUrl] at the catalog, which only the host can load
 * @property {"none"|"pending"|"approved"} [requestStatus] whether an open
 *   request asks for the film; absent when Evey does not say
 */

/**
 * @typedef {Object} SagaGap
 * @property {string} collectionId
 * @property {string} name
 * @property {number|string} [tmdbId]
 * @property {number} owned
 * @property {string} [posterItemId] a film of the saga in the library, whose poster stands for it
 * @property {MissingFilm[]} [missing]
 */

/**
 * What evey.media.gaps answers.
 * @typedef {Object} Gaps
 * @property {SeriesGap[]} [series]
 * @property {SagaGap[]} [sagas]
 */

/**
 * One file in a library trash, as evey.media.trashed lists it.
 * @typedef {Object} TrashedFile
 * @property {string} trashedPath where the file sits now: its name in every call
 * @property {string} originalPath where a restore puts it back
 * @property {string} libraryId
 * @property {string} libraryName
 * @property {number} size bytes, the file alone
 * @property {number} companions subtitles, artwork and the like trashed with it
 * @property {number} companionsSize bytes
 * @property {string} trashedAt RFC 3339
 * @property {string} [title] of the film, or of the episode: empty for a
 *   file Evey kept no record of
 * @property {number} [year]
 * @property {"movie"|"episode"|""} [itemType]
 * @property {string} [seriesTitle] of an episode
 * @property {number} [season]
 * @property {number} [episode]
 * @property {"duplicate"|"duplicate_episode"|"manual"|""} [reason] why it was trashed
 * @property {string} [keptPath] the copy kept instead, for a duplicate
 * @property {string} [trashedBy] the administrator's name
 * @property {boolean} [hasPoster]
 */

/**
 * One line of a report: a title, and what the kind of line needs.
 * @typedef {Object} ReportLine
 * @property {string} title
 * @property {string} [id] the item still being copied, on a pending line
 * @property {number} [count] files moved, on a line that sums a group up
 * @property {number} [bytes]
 * @property {string} [reason] why it failed, in the host's words
 * @property {string} [episodeId] on a line of a merge: the episode it is about
 * @property {string} [path] on a line of a merge: where its file is
 * @property {string} [skip] why Evey left it out: of a request "already_requested",
 *   "in_library" or "unknown"; of a merge "conflict_episode", "conflict_path",
 *   "missing_file", "no_file", "outside_library" or "unreadable_name"
 */

/**
 * How a report is undone: files put back where they were, or findings
 * listed again.
 * @typedef {{type: "restore", paths: string[]} | {type: "setAside", keys: string[]}} Undo
 */

/**
 * What an action did, for the one report component.
 * @typedef {Object} Report
 * @property {"trash"|"purge"|"restore"|"request"|"merge"|"notDup"|"ignore"} kind
 * @property {ReportLine[]} done
 * @property {ReportLine[]} failed
 * @property {ReportLine[]} pending moves still copying to another disk
 * @property {ReportLine[]} skipped what Evey left out without an error
 * @property {number} freedBytes
 * @property {Undo} [undo]
 * @property {number} [automations] on a request: the automations that pass
 *   requests on; 0 means nothing will pick them up
 * @property {boolean} [emptied] on a merge: an emptied entry left the library
 * @property {boolean} [rescan] on a merge: a scan of the library was started
 */

export const MOVIE = "MEDIA_ITEM_TYPE_MOVIE";
export const SERIES = "MEDIA_ITEM_TYPE_SERIES";
