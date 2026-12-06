/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readJson } from "../src/manifest.mjs";
import { MANIFEST_PATH } from "./paths.mjs";

export const RELEASE_SOURCE = Object.freeze(readJson("src/config/app/data/release-source.json"));
export const PRODUCT_VERSION_PATTERN = new RegExp(RELEASE_SOURCE.versionPattern, "u");

export const PRODUCT_NAME = readJson(MANIFEST_PATH).productName;
