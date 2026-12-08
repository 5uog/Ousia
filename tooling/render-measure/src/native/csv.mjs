/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PRESENTMON } from "../../config/presentmon.mjs";

/** @param {string} text */
export function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        field += character;
        index += 1;
      } else quoted = !quoted;
    } else if (!quoted && character === ",") {
      row.push(field);
      field = "";
    } else if (!quoted && (character === "\n" || character === "\r")) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += character;
  }
  if (field.length || row.length) rows.push([...row, field]);
  return { rows, unterminatedQuote: quoted };
}

/** @param {string | null} text @param {number} pid */
export function inspectPresentMonCsv(text, pid) {
  if (text === null || !text.trim()) return {
    state: "no-samples",
    header: [],
    rows: 0,
    validRows: 0,
    malformedRows: 0
  };
  const { rows, unterminatedQuote } = parseCsv(text.replace(/^\uFEFF/u, ""));
  const [
    header = [],
    ...data
  ] = rows;
  const pidIndex = header.indexOf(PRESENTMON.csvColumns.pid), chainIndex = header.indexOf(PRESENTMON.csvColumns.swapChain);
  const clockIndex = header.findIndex((field) => PRESENTMON.csvColumns.clocks.includes(field));
  const headerValid = pidIndex >= 0 && chainIndex >= 0 && clockIndex >= 0 && new Set(header).size === header.length;
  const validRows = headerValid ? data.filter((row) => row.length === header.length && row[pidIndex] === String(pid) && Boolean(row[chainIndex]?.trim()) && /^\d+$/u.test(row[clockIndex])).length : 0;
  const malformedRows = data.length - validRows;
  const state = !headerValid || unterminatedQuote || malformedRows > 0 ? "invalid-csv" : validRows ? "samples" : "no-samples";
  return { state, header, rows: data.length, validRows, malformedRows };
}
