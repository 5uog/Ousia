/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/** @param {{outcome?: {code?: number | null, signal?: string | null, error?: unknown} | null, early?: boolean, timedOut?: boolean, stop?: {status?: number | null, error?: unknown, signal?: string | null} | null, hasRows?: boolean, csv?: {state: string}, csvError?: unknown}} record */
export function classifyPresentMonRecord(record) {
  if (record.timedOut || record.early || record.outcome?.code !== 0 || record.outcome?.signal || record.outcome?.error || record.stop?.status !== 0 || record.stop?.signal || record.stop?.error || record.csvError || record.csv?.state === "invalid-csv") return "failed-or-incomplete";
  return record.hasRows ? "captured-unverified" : "no-samples";
}

/** @param {any} initial @param {any} result @param {boolean} broker */
export function resolveNativeCoverage(initial, result, broker) {
  const records = broker ? result?.records : result;
  const raw = broker ? result?.rawError ? "failed-or-missing" : result?.raw?.state ?? (initial.rawNative === "not-requested" ? "not-requested" : "failed-or-missing") : undefined;
  let native = initial.native;
  if (native !== "not-requested" && native !== "unavailable") {
    if (!result || (broker && result.reason !== "scenario-finished") || result.presentMonError) native = native === "startup-failed" ? native : "failed-or-missing";
    else if (records?.some((record) => record.status === "captured-unverified")) native = records.every((record) => ["captured-unverified", "no-samples"].includes(record.status)) ? "captured-unverified" : "partial-capture";
    else if (records?.length && records.every((record) => record.status === "no-samples")) native = "no-samples";
    else native = "failed-or-missing";
  }
  const complete = (!broker || (result?.reason === "scenario-finished" && ["captured-unverified", "not-requested"].includes(native))) && (!raw || ["captured-unverified", "not-requested"].includes(raw));
  return { native, rawNative: raw, complete, records: records ?? null, raw: broker ? result?.raw ?? null : null, presentMonError: broker ? result?.presentMonError ?? null : null, rawError: broker ? result?.rawError ?? null : null, reason: broker ? result?.reason ?? null : null, rawPolicy: broker ? result?.rawPolicy ?? null : null, rawFallback: broker ? result?.rawFallback ?? null : null };
}
