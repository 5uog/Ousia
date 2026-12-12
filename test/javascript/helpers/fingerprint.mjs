/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export function referenceFingerprint(file) {
  const bytes = readFileSync(file);
  return { file, size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
}
