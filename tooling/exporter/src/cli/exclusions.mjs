/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { EXPORT_EXCLUDE_KINDS } from "../../config/options.mjs";
import { normalizePath } from "../../../repository/src/filesystem/file-policy.mjs";
import { exportIssue } from "./help.mjs";

const EXCLUDE_KINDS = new Set(EXPORT_EXCLUDE_KINDS);

function normalizeExtensionValue(value) {
  const normalized = String(value || "").trim().toLowerCase();

  if (!normalized) return "";
  return normalized.startsWith(".") ? normalized : `.${normalized}`;
}

export function parseExcludeRules(rawRule, errors) {
  const raw = String(rawRule || "").trim();
  const separatorIndex = raw.indexOf(":");

  if (separatorIndex <= 0) {
    errors.push(exportIssue("excludeSyntax", raw));
    return [];
  }

  const kind = raw.slice(0, separatorIndex).trim().toLowerCase();
  const rawValue = raw.slice(separatorIndex + 1).trim();

  if (!EXCLUDE_KINDS.has(kind)) {
    errors.push(exportIssue("unknownExcludeKind", kind));
    return [];
  }

  if (!rawValue) {
    errors.push(exportIssue("emptyExcludeValue", kind));
    return [];
  }

  const rules = [];
  const seen = new Set();

  for (const rawPart of rawValue.split(",")) {
    const value = kind === "ext" ? normalizeExtensionValue(rawPart) : normalizePath(String(rawPart || "").trim());

    if (!value) {
      errors.push(exportIssue("emptyExcludeValue", kind));
      continue;
    }

    const key = `${kind}:${value}`;
    if (seen.has(key)) continue;

    seen.add(key);
    rules.push(Object.freeze({ kind, value, raw: key }));
  }

  return rules;
}
