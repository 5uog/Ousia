/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readJson } from "../src/manifest.mjs";

const png = readJson("src/config/app/data/png.json");
const chunkHeaderBytes = png.chunk.lengthBytes + png.chunk.typeBytes;

export const PNG_STRUCTURE = Object.freeze({ ...png, chunkHeaderBytes, chunkOverhead: chunkHeaderBytes + png.chunk.crcBytes });
