/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const GIF_MIME = "image/gif";
export const GIF_SIGNATURES = Object.freeze(["GIF87a", "GIF89a"] as const);
export const GIF_SIGNATURE_LENGTH = GIF_SIGNATURES[0].length;
export const GIF_STRUCTURE = Object.freeze({
  screen: { bytes: 13, minimumFileBytes: 14, widthOffset: 6, heightOffset: 8, packedOffset: 10 },
  image: { bytes: 9, leftOffset: 0, topOffset: 2, widthOffset: 4, heightOffset: 6, packedOffset: 8 },
  colorTable: { presentMask: 0x80, sizeMask: 7, bytesPerColor: 3 },
  marker: { trailer: 0x3b, extension: 0x21, image: 0x2c },
  lzw: { minimumCodeSize: 2, maximumCodeSize: 8 }
});
