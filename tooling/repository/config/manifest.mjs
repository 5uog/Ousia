/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readJson } from "../src/metadata/manifest.mjs";
import { MANIFEST_PATH } from "./paths.mjs";

const trust = readJson("src/config/app/data/distribution/update-public-key.json");
export const RELEASE_SOURCE = Object.freeze({ ...readJson("src/config/app/data/distribution/release-source.json"), signaturePublicKey: trust.publicKey });
export const PRODUCT_VERSION_PATTERN = new RegExp(RELEASE_SOURCE.versionPattern, "u");

export const PRODUCT_NAME = readJson(MANIFEST_PATH).productName;
