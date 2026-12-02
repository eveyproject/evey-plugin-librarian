// The Duplicates tab: copies of one film, the spares offered to the trash.
import { isDupKey } from "../domain/dismissal.js";
import { findDuplicates } from "../domain/duplicates.js";
import { byTitle, duplicateRow, most, movesOf } from "../domain/rows.js";
import { memo, perItem } from "../state/memo.js";
import { duplicatesView } from "../ui/views/duplicates.js";

// What of the state changes a group's row: the copy chosen to be kept and
// the copies whose move stalled, among its own.
const marks = (group, keep, stalled) => group.entries.map((entry) => (keep[entry.id] ? "k" : "") + (stalled[entry.id] ? "s" : "")).join();

/** "12.5 GB to recover", or that there is nothing to. */
function recover(ui, bytes) {
  const saved = ui.size(bytes);
  return saved ? ui.t("toRecover", saved) : ui.t("nothingToRecover");
}

/** @type {import("./index.js").TabDescriptor} */
export const duplicates = {
  id: "dups",
  icon: "copies",
  label: (t) => t("tabDups"),
  source: (state) => state.items,
  rows() {
    // Three steps, each kept while its own inputs stay: grouping only after
    // a read of the libraries, a row only when its group or its marks
    // change, so choosing a copy works one group out again and no other.
    const groups = memo((items, pending) => findDuplicates(items.filter((item) => !pending[item.id])));
    const row = perItem(duplicateRow, marks);
    const rows = memo((all, dismissed, keep, stalled) => all.map((group) => row(group, keep, stalled)).filter((one) => !dismissed[one.asideKey]));
    return (state) => rows(groups(state.items, state.pending), state.dismissed, state.keep, state.stalled);
  },
  measure: "bytes",
  // A film came without its path: the viewer lacks media.files.
  facts: (rows) => ({ pathless: rows.some((row) => row.pathless) }),
  sorts: [
    { id: "recover", label: (t) => t("sortRecover"), order: most("bytes") },
    { id: "copies", label: (t) => t("sortCopies"), order: (a, b) => b.group.entries.length - a.group.entries.length || byTitle(a, b) },
    { id: "title", label: (t) => t("sortTitle"), order: byTitle },
  ],
  filter: (t) => t("filterTitle"),
  aside: { kind: "notDup", owns: isDupKey, line: (t, n) => t("dismissedLine", n) },
  adds: recover,
  holds: (ui, count, total) => ui.t("groupsSum", count, recover(ui, total)),
  selected: (t, n) => t("selectedGroups", n),
  bulk: [
    { label: (t) => t("bulkNotDup"), icon: "neq", run: "setAsidePicked" },
    {
      label: (t) => t("bulkKeep"),
      icon: "star",
      variant: "primary",
      run: "trashPicked",
      host: true,
      offered: (state, picked) => state.canTrash && movesOf(picked).length > 0,
    },
  ],
  view: duplicatesView,
};
