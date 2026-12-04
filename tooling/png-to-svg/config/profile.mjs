/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PROJECT_ROOT, ASSET_PATHS, SVG_ASSET_PATH } from "../../repository/config/paths.mjs";

const sourceDirectory = dirname(fileURLToPath(import.meta.url));
export const TOOL_ROOT = resolve(sourceDirectory, "..");
export { PROJECT_ROOT };
export const SOURCE_ROOT = resolve(PROJECT_ROOT, ASSET_PATHS.directory);
export const OUTPUT_ROOT = resolve(PROJECT_ROOT, SVG_ASSET_PATH);

export const PNG_TO_SVG_PROFILE = Object.freeze({ sourceExtension: ".png", outputExtension: ".svg", targetSize: 24, maxExtent: 20, alphaThreshold: 128, minimumDominantColorRatio: 0.97, coordinatePrecision: 5, coordinateZeroTolerance: 0.0000005 });

export const ASSET_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
