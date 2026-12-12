/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { absolute } from "../filesystem/paths.mjs";

export function readJson(path) {
  return JSON.parse(readFileSync(absolute(path), "utf8"));
}
