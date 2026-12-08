/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PRODUCT_NAME } from "../../config/manifest.mjs";

export function temporaryDirectory(scope) {
  return mkdtempSync(join(tmpdir(), `${PRODUCT_NAME.toLowerCase()}-${scope}-`));
}
