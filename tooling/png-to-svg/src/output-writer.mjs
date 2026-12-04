/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createRequire } from "node:module";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, extname, join } from "node:path";

const require = createRequire(import.meta.url);
const { errorText } = require("../../messages/src/catalog.cjs");

export function outputNameFor(sourceName) {
  return `${basename(sourceName, extname(sourceName))}.svg`;
}

export function writeOutputs(outputRoot, generated) {
  mkdirSync(outputRoot, { recursive: true });
  const expectedNames = new Set(generated.map((entry) => entry.outputName));

  for (const entry of readdirSync(outputRoot, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith(".svg") && !expectedNames.has(entry.name))
      rmSync(join(outputRoot, entry.name));
  }

  let changed = 0;

  for (const entry of generated) {
    const outputPath = join(outputRoot, entry.outputName);
    let current = null;

    try {
      current = readFileSync(outputPath, "utf8");
    } catch {
      // Missing output is handled by the write below.
    }

    if (current !== entry.svg) {
      writeFileSync(outputPath, entry.svg, "utf8");
      changed += 1;
    }
  }

  return changed;
}

export function checkOutputs(outputRoot, generated) {
  const failures = [];
  let existingNames = [];

  try {
    existingNames = readdirSync(outputRoot, { withFileTypes: true }).filter((entry) => entry.isFile() && entry.name.endsWith(".svg")).map((entry) => entry.name).sort();
  } catch {
    failures.push(errorText("tooling.png_to_svg.output_issue_01", () => outputRoot));
    return failures;
  }

  const expectedNames = generated.map((entry) => entry.outputName).sort();

  for (const stale of existingNames.filter((name) => !expectedNames.includes(name)))
    failures.push(errorText("tooling.png_to_svg.output_issue_02", () => stale));

  for (const missing of expectedNames.filter((name) => !existingNames.includes(name)))
    failures.push(errorText("tooling.png_to_svg.output_issue_03", () => missing));

  for (const entry of generated) {
    const outputPath = join(outputRoot, entry.outputName);

    try {
      if (readFileSync(outputPath, "utf8") !== entry.svg)
        failures.push(errorText("tooling.png_to_svg.output_issue_04", () => entry.outputName));
    } catch {
      // Missing outputs are reported above.
    }
  }

  return failures;
}
