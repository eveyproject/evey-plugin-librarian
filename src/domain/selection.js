// The selection of a tab: a record of row keys. Only the rows the filter
// shows count, so a bulk action never reaches a row out of sight.

/**
 * @template {{key: string}} R
 * @param {R[]} rows the rows shown
 * @param {Record<string, true>} selection
 * @returns {R[]} the selected ones, in the order shown
 */
export function pickedOf(rows, selection) {
  return rows.filter((row) => selection[row.key]);
}

/**
 * What "Select all" gives: every row shown, or nothing when they all are
 * selected already.
 * @param {{key: string}[]} rows the rows shown
 * @param {Record<string, true>} selection
 * @returns {Record<string, true>}
 */
export function toggleAll(rows, selection) {
  if (rows.length && rows.every((row) => selection[row.key])) return {};
  return Object.fromEntries(rows.map((row) => [row.key, true]));
}

/**
 * @param {object[]} rows
 * @param {string} field a numeric field of the rows: "bytes", "missing"
 * @returns {number}
 */
export function sumOf(rows, field) {
  return rows.reduce((total, row) => total + (Number(row[field]) || 0), 0);
}
