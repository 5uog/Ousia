/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { MANIFEST_PATH } from "../config/paths.mjs";
import { absolute } from "./paths.mjs";

export function readJson(path) {
  return JSON.parse(readFileSync(absolute(path), "utf8"));
}

export const PRODUCT_VERSION_PATTERN = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-rc\.[1-9]\d*(?:\.[1-9]\d*)?)?$/u;

export const PRODUCT_NAME = readJson(MANIFEST_PATH).productName;
