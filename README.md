# 🗂️ Librarian

**Tidy up your Evey library: find the films you have twice and keep the best copy, see the episodes your series miss, request the films your sagas lack, and empty the trash when you are sure.**

![The Librarian page: four tabs with their counts, every duplicate with its quality, size and file, the best copy marked](docs/admin-page.webp)

## What it does

- ♻️ **Finds duplicates.** The same film twice (or more) in your libraries, with each copy's quality side by side: resolution, codec, bitrate, audio, size.
- 🏆 **Marks the best copy.** Higher resolution first, then HDR, colour depth and bitrate.
- 🎯 **Only real copies.** Same title *and* same year, file names that agree, the same edition (a 3D, Extended or Director's Cut version is never a spare of the regular one) and the same length. A film that Evey misidentified, or another film of the same name, is left out.
- 🧲 **Merges a series split over two folders.** The same series twice because its episodes sit in two folders? Each entry shows its folder, seasons, episodes and size, and *Merge here* brings the others into the folder you keep. Evey moves the files, renames them so they stay together, and the episodes keep their watch history; an episode both folders have stays in place and can go to the trash.
- 🙈 **Not a duplicate?** One click sets a group aside for good; *Show them again* brings everything back.
- 🗑️ **Clears the spares, safely.** One click on *Keep the best, trash the others*, or *Trash* on a single copy. Evey asks first, and the files only go to the library trash (see below).
- ⭐ **You choose what stays.** The best copy is not the one you want? *Keep this one* on any other copy makes it the kept one; the size to recover and the buttons follow.
- ☑️ **Many at once.** Tick groups, sagas, series or trashed files, or *Select all* that the filter shows, and act on the lot: keep the best of each, set aside, request, restore, delete.
- 🧩 **Incomplete sagas.** You hold *Alien* and *Alien 3* but not *Aliens*? Evey knows each saga's films from TMDB and lists the released ones you lack. Titles numbered in their name (*Rocky II* and *III* without *Rocky*) are caught too.
- 📨 **Request what is missing.** A missing film is one click from a request in Evey, a whole saga too; a film already requested says so. Films only: Evey has no request for a series or a season yet.
- 📺 **Missing episodes.** For each series, the aired episodes you do not have, season by season ("Season 2: episodes 1-3, 5", "Season 3: the whole season"), each episode with its title and air date. A series TMDB does not know is read from the holes in your own numbering.
- ♻️ **The trash, in the page.** Every file in the library trash folders, with its poster, where it came from, its size, when it went and why (a duplicate and the copy kept instead, an episode a merge left over, or by hand) and who sent it: restore it, delete it for good, or empty the trash. Evey confirms every deletion itself.
- 🔎 **Filter and sort.** Each tab filters by title as you type and sorts by what matters there (space to recover, films missing, newest in the trash).
- 🧾 **A report after each action.** What went through, what is still being copied, what failed and why, with *Undo* where there is a way back.
- 🗂️ **Four tabs.** Duplicates · Incomplete sagas · Missing episodes · Trash, each with its count and what it adds up to; each finding can be ignored, and brought back.
- 🔗 **One click to TMDB or IMDb.** Each film, series, saga, season and missing episode links to its public page, to check a copy is the right film or to see what you lack.
- 🔒 **For administrators only.** Everything lives on one admin page; the people browsing your libraries never see it.

![The Incomplete sagas tab: the released films each started saga lacks](docs/sagas.webp)

![The Missing episodes tab: the aired episodes each series lacks, season by season](docs/episodes.webp)

![A series kept in two folders: each entry with its folder, seasons, episodes and size, and Merge here](docs/merge.webp)

![The Trash tab: each file with its poster, where it came from, why it is there and who sent it](docs/trash.webp)

## Install

1. In Evey, open **Admin > Plugins** and click **Install Plugin**.
2. Choose **From URL** and paste `https://github.com/eveyproject/evey-plugin-librarian`.
3. The preview says it is **Signed by Evey project**. Click **Install**.

The page then appears in the admin menu, under **Plugins > Librarian**.

> Needs Evey **0.1.18** or later: an older Evey refuses the `media.request` and `media.merge` permissions at install.

## Using it

Open **Admin > Plugins > Librarian**. The top line tells you how many films were checked and how much space you would get back by keeping only the best copy of each.

For each duplicate:

| Button | What happens |
|---|---|
| **Open** | Goes to that copy's page in Evey. |
| **TMDB** / **IMDb** | Opens the film's public page in a new tab, to check it is the right film. |
| **Trash** | Moves that one copy to the trash. |
| **Keep this one** | Makes that copy the kept one of its group, instead of the best. |
| **Keep the best, trash the others** | Keeps the copy marked *Best copy* (or the one you chose) and moves the others. |
| **Not a duplicate** | Sets the group aside. It comes back if a new copy shows up. |

Tick several groups, or *Select all*, and the bar above the list offers **Keep the best of each** and **Not duplicates** for the lot.

Before anything moves, **Evey itself** shows what is about to go, from its own records: title, size, quality and file. You confirm or cancel there.

![Evey's own confirmation, before anything moves](docs/trash-confirm.webp)

A series kept in two folders shows both entries with *Merge here* on each: click it on the folder to keep. Evey then shows, from its own plan, every file that will move and the name it will have, and the episodes that will stay where they are and why.

![Evey's own confirmation before a merge: the emptied entry, the receiving one, and each file with where it goes](docs/merge-confirm.webp)

After the move, a report at the top of the tab says what went to the trash and what did not, with the reason, and offers **Undo**.

If the trash folder is on another disk than the film (pooled disks, mergerfs or unRAID), Evey copies the file there in the background: a few minutes for a large film, without blocking the page. The report shows the move as in progress, an Evey notification tells you when it is done, and **Undo** appears then.

### Requesting missing films

On **Incomplete sagas**, **Request** on a film, **Request the missing** on a saga, or **Request the missing films** on a selection asks Evey to create the requests. Evey shows its own confirmation first, with what it will leave out (a film already requested or already in a library). The requests then wait in Evey until one of your automations passes them on; the report tells you when no automation does yet.

### Where do the files go?

Into a folder named **`.evey-trash`** at the root of the library, with the same sub-folders. **Nothing is deleted from your disk** by a move to the trash.

The **Trash** tab lists what those folders hold. **Restore** puts a file back where it was (the title reappears after Evey's next scan); restoring several at once shows you the list first. **Delete** and **Empty the trash** remove files from the disk for good: Evey shows its own confirmation, with the files and the space freed, and there is no undo after it.

## What it can see and do

| | |
|---|---|
| ✅ Reads | titles, years, file paths, sizes and video/audio quality of your films and series |
| ✅ Asks | Evey to move a file to the trash, to delete trashed files for good, or to request a missing film: you always confirm in Evey's own window |
| ✅ Asks | Evey to put trashed files back where they were |
| ✅ Reads | what your libraries miss (episodes, saga films), worked out by Evey from TMDB: the plugin never calls TMDB itself |
| ✅ Stores | the groups you set aside as "not a duplicate" and the items you ignore, in its own settings |
| ✅ Opens | TMDB and IMDb pages in a new tab, when you click one of their links |
| ❌ Never | touches a file or connects to the internet itself: a deletion is Evey's, behind Evey's confirmation |

The plugin is an admin page and nothing else: file paths, quality and findings are shown to **administrators only**.

## Questions

**It says "path not available".** You are not signed in as an administrator, or the plugin was installed without its `media.files` permission. Reinstall it and accept the permissions.

**Trash is not offered on my phone or TV.** It works from the admin page in a web browser for now: elsewhere the first try says so, and the Trash tab and the buttons step aside.

**A remake shows up as a duplicate.** It no longer does: two films with the same title but different years are never grouped. For anything else that is not a real copy, use **Not a duplicate**.

**Does it work with series?** Duplicate series are listed (a series is a folder, so there is nothing to trash); saga holes are checked on films.

<details>
<summary><b>For developers</b></summary>

### Permissions

- `public`: titles, years and types through the host bridge.
- `prefs`: the groups set aside as "not a duplicate", in the plugin's own per-profile settings.
- `media.files`: file path, size and quality of each item. Evey puts it on the plugin token only when the viewer is an administrator.
- `media.gaps`: `evey.media.gaps()`, what the libraries miss, worked out by Evey from the TMDB catalog it stores. Administrators only.
- `media.trash`: the admin page may call `evey.media.trash(ids, why)`, `evey.media.restore(paths)`, `evey.media.trashed()`, `evey.media.trashedPoster(path)` and `evey.media.purge(paths | { all: true })`. The host shows its own confirmation before a move and before a deletion, and calls the admin endpoints on the administrator's session; the plugin never holds that right itself.
- `media.request`: the admin page may call `evey.media.request(items)` for missing films. The host confirms and creates the requests on the administrator's session.
- `media.merge`: the admin page may call `evey.media.mergeSeries({ from, into })` for two entries of one series. The host shows what would move, from the server's own plan, and merges on the administrator's session.
- Posters of films that are not in the library come through `evey.media.catalogPoster(url)`: the host fetches them itself, from the TMDB image host only.
- Slot: `admin.nav` (the admin page), and no other.
- Links: `evey.openExternal(url)` opens the https TMDB and IMDb pages, from the ids Evey puts on each item and finding (`tmdbId`, `imdbId`). The host opens nothing else, only on a click.

### Development

The backend (`main.js`) is the minimal gRPC lifecycle stub; all behaviour lives in the admin page. The page is written as ES modules in `src/` and bundled by esbuild into `dist/admin.js`, the one self-contained script Evey loads in its sandboxed frame. Nothing of the tooling ships: no runtime dependency, no minifier, the published script stays readable.

```
src/
  main.js      wiring only
  domain/      pure rules, no DOM, no host, no locale: titles, duplicates, saga holes, quality, the plan
               (with the copy chosen by hand), the row of each finding and what an action on it may touch,
               the selection, request eligibility, and the report built from a host answer
  bridge/      the only code that touches window.evey. It cuts long lists into the batches the host takes
               (200 per trash or restore, 500 per purge, 50 per request) and is the one place that reads a
               refusal: every rejection leaves it with a code (cancelled, cooldown, busy, denied, failed)
  state/       the store, the selectors (rows, visible rows, selection, summaries, each kept until what
               it is made of changes) and the actions
  tabs/        one descriptor per tab: what it lists, its orders, what it adds up, its bulk actions, its
               view. The tab bar, the selectors, the reports and the renderer all read this one list
  i18n/        fr.js, en.js, t() and the formats of a locale (sizes, dates, ages)
  ui/          views from state to DOM; components shared by all, each with its stylesheet block beside
               it; a keyed render keeps the regions whose inputs did not change
tests/         node --test: domain, bridge, store against a fake host, i18n, the built bundle in jsdom,
               and the safety properties (what may never be sent to the trash)
```

Three rules hold the page together:

- **A view never decides what is destroyed.** A button passes the key of what was clicked (a group, a copy, a file) and nothing else; the action looks up, in the state of the moment, what that key means. A region of the page is drawn from its inputs alone and kept while they are the very same values, so it cannot show, or act on, something older than what it was given.
- **A capability is on until Evey says no.** `min_evey_version` guarantees the calls exist; what can still happen is a refusal at run time (a permission not granted, a host without Evey's confirmation window). The first "not permitted" turns the capability off: the Trash tab or the button goes, with one calm sentence.
- **A long list is drawn a screen at a time.** Thirty rows, then thirty more as the end comes near; filtering, sorting and "Select all" work on every row, drawn or not. Rows that leave the list are kept aside and come back as they were. `npm run perf` prints the timings on 500 and 2000 groups.

Adding a tab is one descriptor in `src/tabs/` and its view in `src/ui/views/`.

Dependencies point inward: `ui` reads the state through the selectors and calls actions, actions call the bridge, and `domain` knows none of them. `tabs/` and `main.js` are the outer layer that ties them.

```sh
npm ci
npm run build               # src/ -> dist/admin.js
npm test                    # builds, then runs every suite
npm run perf                # builds, then times the page on large libraries
./scripts/build-zip.sh      # -> out/librarian-<version>.zip (prunes dev dependencies: run npm ci again after it)
```

`dist/` is not committed. Evey installs a plugin from a release zip, whether you paste the zip's address or the repository's (it then takes the latest release), and the zip is always built from `src/` by `scripts/build-zip.sh`: there is no second copy of the bundle to forget. The same sources give the same bytes, and a test fails when they do not.

### Release

The same commit always gives the same zip, so a rebuild can be compared with a published release byte for byte. To release, bump `version` in `plugin.yaml` and push a tag `v<version>`: the workflow builds, signs with the project key and publishes `librarian-<version>.zip`, its cosign signature and its sha256.

The Evey project key has the fingerprint `sha256:c29eb603b19d99a50f3fa6c94b7e92c41710779261e73e0fa31d53a78902e09a`. Compare it with the one the install preview shows before you trust it.

</details>

## License

MIT, see [LICENSE](LICENSE).
