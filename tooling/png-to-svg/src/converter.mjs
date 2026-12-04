/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { extname, join, parse } from "node:path";
import { ASSET_NAME_PATTERN, PNG_TO_SVG_PROFILE } from "../config/profile.mjs";
import { alphaMask, representativeColor, traceMask } from "./contour-tracer.mjs";
import { decodePng } from "./png-decoder.mjs";
import { renderSvg } from "./svg-renderer.mjs";
import { checkOutputs, outputNameFor, writeOutputs } from "./output-writer.mjs";

const require = createRequire(import.meta.url);
const { errorText } = require("../../messages/src/catalog.cjs");
const { logText } = require("../../messages/src/catalog.cjs");

function sourceNames(sourceRoot) {
  return readdirSync(sourceRoot, { withFileTypes: true }).filter((entry) => entry.isFile() && extname(entry.name).toLowerCase() === PNG_TO_SVG_PROFILE.sourceExtension).map((entry) => entry.name).sort((left, right) => left.localeCompare(right));
}

function validateSourceNames(names) {
  if (names.length === 0) throw new Error(errorText("tooling.png_to_svg.source_assets_missing"));

  const folded = new Set();

  for (const name of names) {
    const stem = parse(name).name;
    if (!ASSET_NAME_PATTERN.test(stem) || name !== `${stem}${PNG_TO_SVG_PROFILE.sourceExtension}`) {
      throw new Error(errorText("tooling.png_to_svg.invalid_asset_name", () => name));
    }

    const key = name.toLowerCase();
    if (folded.has(key)) throw new Error(errorText("tooling.png_to_svg.duplicate_asset_name", () => name));

    folded.add(key);
  }
}

export function generateSvgAssets(sourceRoot) {
  const names = sourceNames(sourceRoot);
  validateSourceNames(names);

  return names.map((sourceName) => {
    const image = decodePng(readFileSync(join(sourceRoot, sourceName)));
    const mask = alphaMask(image, PNG_TO_SVG_PROFILE.alphaThreshold);
    const fill = representativeColor(image, mask, PNG_TO_SVG_PROFILE.minimumDominantColorRatio);
    const loops = traceMask(mask, image.width, image.height);
    const svg = renderSvg({ loops, fill, targetSize: PNG_TO_SVG_PROFILE.targetSize, maxExtent: PNG_TO_SVG_PROFILE.maxExtent });
    if (/data:image|<image\b/iu.test(svg))
      throw new Error(errorText("tooling.png_to_svg.embedded_raster_forbidden", () => sourceName));
    return Object.freeze({ sourceName, outputName: outputNameFor(sourceName), svg, width: image.width, height: image.height, contourCount: loops.length });
  });
}

/** @param {{ sourceRoot: string, outputRoot: string, write?: (message: string) => void }} options */
export function syncSvgAssets({ sourceRoot, outputRoot, write = console.log }) {
  const generated = generateSvgAssets(sourceRoot);
  const changed = writeOutputs(outputRoot, generated);

  for (const entry of generated)
    write(logText("tooling.png_to_svg.synced_asset", () => entry.sourceName, () => entry.outputName, () => entry.width, () => entry.height, () => entry.contourCount));

  write(logText("tooling.png_to_svg.sync_completed", () => generated.length, () => changed));

  return {
    exitCode: 0,
    generated,
    changed,
    failures: []
  };
}

/** @param {{ sourceRoot: string, outputRoot: string, write?: (message: string) => void }} options */
export function verifySvgAssets({ sourceRoot, outputRoot, write = console.log }) {
  const generated = generateSvgAssets(sourceRoot);
  const failures = checkOutputs(outputRoot, generated);
  if (failures.length > 0) {
    for (const failure of failures) write(logText("tooling.png_to_svg.failed_asset", () => failure));

    return { exitCode: 1, generated, changed: 0, failures };
  }

  write(logText("tooling.png_to_svg.assets_verified", () => generated.length));

  return {
    exitCode: 0,
    generated,
    changed: 0,
    failures: []
  };
}
