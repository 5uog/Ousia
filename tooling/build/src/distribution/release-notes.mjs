/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { RELEASE_PUBLICATION } from "../../config/release.mjs";
import { PRODUCT_VERSION_PATTERN, RELEASE_SOURCE } from "../../../repository/config/manifest.mjs";
import { compareVersions, parseVersion } from "../../../../src/config/settings/updates/version.ts";

/** @param {string} body @param {string} firstVersion @param {string} tag @param {boolean} prerelease @param {readonly string[]} tags */
export function publicationNotes(body, firstVersion, tag, prerelease, tags) {
  let previous;

  for (const candidate of tags) {
    if (!candidate.startsWith(RELEASE_SOURCE.tagPrefix)) continue;
    const version = candidate.slice(RELEASE_SOURCE.tagPrefix.length);
    const parsed = parseVersion(version, PRODUCT_VERSION_PATTERN);
    if (!parsed || (!prerelease && parsed.rc.length)) continue;
    if (compareVersions(version, firstVersion, PRODUCT_VERSION_PATTERN) !== -1) continue;

    if (previous === undefined || compareVersions(version, previous, PRODUCT_VERSION_PATTERN) === 1) previous = version;
  }

  if (previous === undefined) return body;

  const prefix = body.trim() ? RELEASE_PUBLICATION.comparisonPrefix : RELEASE_PUBLICATION.comparisonPrefix.trimStart();

  return `${body.trimEnd()}${prefix}${RELEASE_SOURCE.tagPrefix}${previous}${RELEASE_PUBLICATION.comparisonSeparator}${tag}\n`;
}
