// The Trash tab: what the library trash folders hold. There while Evey
// lists them here: a host without that window (the mobile app) or a plugin
// without the permission has no such tab.
import { byTitle, least, librariesOf, most, trashRow } from "../domain/rows.js";
import { memo, perItem } from "../state/memo.js";
import { trashView } from "../ui/views/trash.js";

/** @type {import("./index.js").TabDescriptor} */
export const trash = {
  id: "trash",
  icon: "trash",
  label: (t) => t("tabTrash"),
  offered: (state) => state.canListTrash,
  source: (state) => state.trash,
  rows() {
    const row = perItem(trashRow);
    const rows = memo((listing) => listing.items.map((file) => row(file)));
    return (state) => rows(state.trash);
  },
  measure: "bytes",
  facts: (rows) => ({ libraries: librariesOf(rows) }),
  sorts: [
    { id: "newest", label: (t) => t("sortNewest"), order: most("at") },
    { id: "oldest", label: (t) => t("sortOldest"), order: least("at") },
    { id: "largest", label: (t) => t("sortLargest"), order: most("bytes") },
    { id: "smallest", label: (t) => t("sortSmallest"), order: least("bytes") },
    { id: "name", label: (t) => t("sortName"), order: byTitle },
  ],
  filter: (t) => t("filterTrash"),
  byLibrary: true,
  adds: (ui, total) => ui.size(total) || ui.t("trashNothing"),
  holds: (ui, count, total) => ui.t("filesSum", count, ui.size(total)),
  selected: (t, n) => t("selectedFiles", n),
  bulk: [
    { label: (t) => t("bulkDelete"), icon: "trash", variant: "dline", run: "purgePicked", host: true, offered: (state) => state.canPurge },
    // Evey asks nothing for a restore, so the page reviews a bulk one first.
    { label: (t) => t("restore"), icon: "restore", variant: "primary", run: "reviewRestore" },
  ],
  view: trashView,
};
