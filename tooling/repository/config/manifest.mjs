/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readJson } from "../src/manifest.mjs";
import { MANIFEST_PATH } from "./paths.mjs";

export const PRODUCT_VERSION_PATTERN = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-rc\.[1-9]\d*(?:\.[1-9]\d*)?)?$/u;

export const PRODUCT_NAME = readJson(MANIFEST_PATH).productName;
