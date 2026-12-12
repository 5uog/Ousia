/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readJson } from "../src/metadata/manifest.mjs";

const png = readJson("src/constants/image-formats/png.json");
const chunkHeaderBytes = png.chunk.lengthBytes + png.chunk.typeBytes;

export const PNG_STRUCTURE = Object.freeze({ ...png, chunkHeaderBytes, chunkOverhead: chunkHeaderBytes + png.chunk.crcBytes });

export const PNG_ASSET_EXTENSION = ".png";
export const SVG_ASSET = Object.freeze({ extension: ".svg", targetSize: 24, stem: /^[a-z0-9]+(?:-[a-z0-9]+)*$/u });
