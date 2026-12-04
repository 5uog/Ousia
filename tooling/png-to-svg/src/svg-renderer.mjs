/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PNG_TO_SVG_PROFILE } from "../config/profile.mjs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { errorText } = require("../../messages/src/catalog.cjs");

function formatNumber(value) {
  const normalized = Math.abs(value) < PNG_TO_SVG_PROFILE.coordinateZeroTolerance ? 0 : value;
  return normalized.toFixed(PNG_TO_SVG_PROFILE.coordinatePrecision).replace(/\.0+$/u, "").replace(/(\.\d*?)0+$/u, "$1");
}

function boundsOf(loops) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const loop of loops) {
    for (const [x, y] of loop) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }

  if (!Number.isFinite(minX) || maxX <= minX || maxY <= minY)
    throw new Error(errorText("tooling.png_to_svg.degenerate_svg_bounds"));
  return { minX, minY, maxX, maxY };
}

export function renderSvg({ loops, fill, targetSize, maxExtent }) {
  if (!(targetSize > 0)) throw new Error(errorText("tooling.png_to_svg.invalid_target_size"));
  if (!(maxExtent > 0 && maxExtent <= targetSize)) throw new Error(errorText("tooling.png_to_svg.invalid_max_extent"));

  const bounds = boundsOf(loops);
  const sourceWidth = bounds.maxX - bounds.minX;
  const sourceHeight = bounds.maxY - bounds.minY;
  const scale = maxExtent / Math.max(sourceWidth, sourceHeight);
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;
  const targetCenter = targetSize / 2;

  const transform = ([x, y]) => [targetCenter + (x - centerX) * scale, targetCenter + (y - centerY) * scale];
  const subpaths = loops.map((loop) => {
    const transformed = loop.map(transform);
    const [firstX, firstY] = transformed[0];
    const commands = [`M ${formatNumber(firstX)} ${formatNumber(firstY)}`];

    for (const [x, y] of transformed.slice(1)) commands.push(`L ${formatNumber(x)} ${formatNumber(y)}`);

    commands.push("Z");

    return commands.join(" ");
  });

  return ['<svg xmlns="http://www.w3.org/2000/svg"', `     width="${formatNumber(targetSize)}"`, `     height="${formatNumber(targetSize)}"`, `     viewBox="0 0 ${formatNumber(targetSize)} ${formatNumber(targetSize)}"`, '     fill="none">', `  <path d="${subpaths.join(" ")}" fill="${fill}" fill-rule="evenodd" clip-rule="evenodd" />`, "</svg>", ""].join("\n");
}
