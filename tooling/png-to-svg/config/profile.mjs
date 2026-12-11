/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PROJECT_ROOT, ASSET_PATHS, SVG_ASSET_PATH } from "../../repository/config/paths.mjs";

import { PNG_ASSET_EXTENSION, SVG_ASSET } from "../../repository/config/image-formats.mjs";

const sourceDirectory = dirname(fileURLToPath(import.meta.url));
export const TOOL_ROOT = resolve(sourceDirectory, "..");
export { PROJECT_ROOT };
export const SOURCE_ROOT = resolve(PROJECT_ROOT, ASSET_PATHS.directory);
export const OUTPUT_ROOT = resolve(PROJECT_ROOT, SVG_ASSET_PATH);

export const PNG_TO_SVG_PROFILE = Object.freeze({ sourceExtension: PNG_ASSET_EXTENSION, outputExtension: SVG_ASSET.extension, targetSize: SVG_ASSET.targetSize, maxExtent: 20, alphaThreshold: 128, minimumDominantColorRatio: 0.97, coordinatePrecision: 5, coordinateZeroTolerance: 0.0000005 });

export const PNG_COLOR = Object.freeze({ grayscale: 0, truecolor: 2, indexed: 3, grayscaleAlpha: 4, truecolorAlpha: 6 });
export const CHANNELS_BY_COLOR_TYPE = new Map([
  [PNG_COLOR.grayscale, 1],
  [PNG_COLOR.truecolor, 3],
  [PNG_COLOR.indexed, 1],
  [PNG_COLOR.grayscaleAlpha, 2],
  [PNG_COLOR.truecolorAlpha, 4]
]);

export const ALLOWED_BIT_DEPTHS = new Map([
  [PNG_COLOR.grayscale, new Set([1, 2, 4, 8, 16])],
  [PNG_COLOR.truecolor, new Set([8, 16])],
  [PNG_COLOR.indexed, new Set([1, 2, 4, 8])],
  [PNG_COLOR.grayscaleAlpha, new Set([8, 16])],
  [PNG_COLOR.truecolorAlpha, new Set([8, 16])]
]);

export const PNG_FILTER = Object.freeze({ none: 0, sub: 1, up: 2, average: 3, paeth: 4 });
export const PNG_SAMPLE = Object.freeze({ bitsPerByte: 8, wideBitDepth: 16, wideSampleBytes: 2, maxByte: 255, paletteChannels: 3, outputChannels: 4, redIndex: 0, greenIndex: 1, blueIndex: 2, alphaIndex: 3, histogramQuantizationShift: 4, ratioDiagnosticPrecision: 4, hexadecimalRadix: 16, hexadecimalDigits: 2 });
export const PNG_METHOD = Object.freeze({ deflate: 0, adaptiveFiltering: 0, nonInterlaced: 0 });
export const CONTOUR = Object.freeze({ directionCount: 4, minimumVertices: 3, east: 0, south: 1, west: 2, north: 3, rightTurn: 1, straight: 0, leftTurn: 3, reverse: 2 });

export const CONTOUR_TURN_PRIORITY = Object.freeze([CONTOUR.rightTurn, CONTOUR.straight, CONTOUR.leftTurn, CONTOUR.reverse]);

export const ASSET_NAME_PATTERN = SVG_ASSET.stem;
