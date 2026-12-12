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

export const MONOCHROME_PROFILE = Object.freeze({ histogramQuantizationShift: 4, ratioDiagnosticPrecision: 4 });

export const CONTOUR = Object.freeze({ directionCount: 4, minimumVertices: 3, east: 0, south: 1, west: 2, north: 3, rightTurn: 1, straight: 0, leftTurn: 3, reverse: 2 });

export const CONTOUR_TURN_PRIORITY = Object.freeze([CONTOUR.rightTurn, CONTOUR.straight, CONTOUR.leftTurn, CONTOUR.reverse]);

export const ASSET_NAME_PATTERN = SVG_ASSET.stem;
