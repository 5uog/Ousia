/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";

/** @param {string} name */
function anchor(name) {
  return readFileSync(new URL(`./wix/${name}.xml.fragment`, import.meta.url), "utf8").trimEnd();
}

export const MSI_LICENCE_UI = Object.freeze({ insertion: anchor("insertion"), welcome: anchor("welcome"), back: anchor("back"), scope: anchor("scope"), feature: anchor("feature") });
