/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import png from "./image-formats/png.json";

export const PNG_MIME = "image/png";
export const PNG_DATA_URL_PREFIX = `data:${PNG_MIME};base64,`;
export const PNG_SIGNATURE = Object.freeze(png.signature);
const pngChunkHeaderBytes = png.chunk.lengthBytes + png.chunk.typeBytes;
const pngChunkOverhead = pngChunkHeaderBytes + png.chunk.crcBytes;
export const PNG_STRUCTURE = Object.freeze({ ...png, chunkHeaderBytes: pngChunkHeaderBytes, chunkOverhead: pngChunkOverhead, minimumBytes: PNG_SIGNATURE.length + png.header.bytes + 2 * pngChunkOverhead });
