// The Incomplete sagas tab: the released films each started saga lacks,
// from TMDB, and the holes read from the numbers in the titles.
import { collectionKey, holeKey, isSagaKey } from "../domain/dismissal.js";
import { byTitle, holeRow, least, most, sagaRow } from "../domain/rows.js";
import { findSagaHoles } from "../domain/sagas.js";
import { memo, perItem } from "../state/memo.js";
import { sagasView } from "../ui/views/sagas.js";

// What of the state changes a saga's row: which of its films a request
// was answered for.
const answered = (saga, settled) => (saga.missing || []).map((film) => (settled[Number(film.tmdbId)] ? "s" : "")).join();

/** @type {import("./index.js").TabDescriptor} */
export const sagas = {
  id: "sagas",
  icon: "saga",
  label: (t) => t("tabSagas"),
  source: (state) => state.gaps,
  rows() {
    const saga = perItem(sagaRow, answered);
    const hole = perItem(holeRow);
    const holes = memo((items, pending) => findSagaHoles(items.filter((item) => !pending[item.id])));
    const rows = memo((gaps, found, dismissed, settled) => [
      ...(gaps.sagas || []).filter((one) => !dismissed[collectionKey(one)]).map((one) => saga(one, settled)),
      ...found.filter((one) => !dismissed[holeKey(one)]).map((one) => hole(one)),
    ]);
    return (state) => rows(state.gaps, holes(state.items, state.pending), state.dismissed, state.settled);
  },
  measure: "missing",
  sorts: [
    { id: "missing", label: (t) => t("sortMissing"), order: most("missing") },
    { id: "closest", label: (t) => t("sortClosest"), order: least("missing") },
    { id: "title", label: (t) => t("sortTitle"), order: byTitle },
  ],
  filter: (t) => t("filterTitle"),
  aside: { kind: "ignore", owns: isSagaKey, line: (t, n) => t("ignoredLine", n) },
  adds: (ui, total) => ui.t("filmsMissing", total),
  holds: (ui, count, total) => ui.t("sagasSum", count, total),
  selected: (t, n) => t("selectedSagas", n),
  bulk: [
    { label: (t) => t("ignore"), icon: "hide", run: "setAsidePicked" },
    {
      label: (t) => t("bulkRequest"),
      icon: "send",
      variant: "primary",
      run: "requestPicked",
      host: true,
      offered: (state, picked) => state.canRequest && picked.some((row) => row.requestable && row.requestable.length > 0),
    },
  ],
  view: sagasView,
};
