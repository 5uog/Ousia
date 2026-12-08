/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { PNG_TO_SVG_PROFILE } from "../config/profile.mjs";

export function outputNameFor(sourceName) {
  return `${basename(sourceName, extname(sourceName))}${PNG_TO_SVG_PROFILE.outputExtension}`;
}

export function writeOutputs(outputRoot, generated) {
  mkdirSync(outputRoot, { recursive: true });

  let changed = 0;

  for (const entry of generated) {
    const outputPath = join(outputRoot, entry.outputName);
    let current = null;

    try {
      current = readFileSync(outputPath, "utf8");
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }

    if (current !== entry.svg) {
      writeFileSync(outputPath, entry.svg, "utf8");
      changed += 1;
    }
  }

  return changed;
}
