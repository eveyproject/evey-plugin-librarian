// The Missing episodes tab: the aired episodes each series lacks.
import { isSeriesKey, seriesKey } from "../domain/dismissal.js";
import { byTitle, most, seriesRow } from "../domain/rows.js";
import { memo, perItem } from "../state/memo.js";
import { episodesView } from "../ui/views/episodes.js";

/** @type {import("./index.js").TabDescriptor} */
export const episodes = {
  id: "episodes",
  icon: "tv",
  label: (t) => t("tabEpisodes"),
  source: (state) => state.gaps,
  rows() {
    const row = perItem(seriesRow);
    const rows = memo((gaps, dismissed) => (gaps.series || []).filter((one) => !dismissed[seriesKey(one)]).map((one) => row(one)));
    return (state) => rows(state.gaps, state.dismissed);
  },
  measure: "missing",
  sorts: [
    { id: "missing", label: (t) => t("sortMissing"), order: most("missing") },
    { id: "title", label: (t) => t("sortTitle"), order: byTitle },
  ],
  filter: (t) => t("filterTitle"),
  aside: { kind: "ignore", owns: isSeriesKey, line: (t, n) => t("ignoredLine", n) },
  adds: (ui, total) => ui.t("episodesMissing", total),
  holds: (ui, count, total) => ui.t("seriesSum", count, total),
  selected: (t, n) => t("selectedSeries", n),
  // No request here: Evey has none for a series or a season.
  bulk: [{ label: (t) => t("ignore"), icon: "hide", run: "setAsidePicked" }],
  view: episodesView,
};
