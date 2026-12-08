/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { TextDecoder } from "node:util";
import { shouldRenderAsBinaryFile } from "../../../repository/src/filesystem/file-policy.mjs";

export function readExportSource(path, size) {
  if (shouldRenderAsBinaryFile(path, size)) return null;

  const bytes = readFileSync(path);
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return null;
  }
}
