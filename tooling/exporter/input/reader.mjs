/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { TextDecoder } from "node:util";
import { TEXT_ENCODING } from "../../shared/repository/config/format/text.mjs";
import { shouldRenderAsBinaryFile } from "../../shared/repository/filesystem/file-policy.mjs";

export function readExportSource(path, size) {
  if (shouldRenderAsBinaryFile(path, size)) return null;

  const bytes = readFileSync(path);
  try {
    return new TextDecoder(TEXT_ENCODING.name, TEXT_ENCODING.lossless).decode(bytes);
  } catch {
    return null;
  }
}
