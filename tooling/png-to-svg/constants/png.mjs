/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const PNG_COLOR = Object.freeze({ grayscale: 0, truecolor: 2, indexed: 3, grayscaleAlpha: 4, truecolorAlpha: 6 });
export const CHANNELS_BY_COLOR_TYPE = new Map([
  [PNG_COLOR.grayscale, 1],
  [PNG_COLOR.truecolor, 3],
  [PNG_COLOR.indexed, 1],
  [PNG_COLOR.grayscaleAlpha, 2],
  [PNG_COLOR.truecolorAlpha, 4]
]);

export const ALLOWED_BIT_DEPTHS = new Map([
  [PNG_COLOR.grayscale, new Set([1, 2, 4, 8, 16])],
  [PNG_COLOR.truecolor, new Set([8, 16])],
  [PNG_COLOR.indexed, new Set([1, 2, 4, 8])],
  [PNG_COLOR.grayscaleAlpha, new Set([8, 16])],
  [PNG_COLOR.truecolorAlpha, new Set([8, 16])]
]);

export const PNG_FILTER = Object.freeze({ none: 0, sub: 1, up: 2, average: 3, paeth: 4 });
export const PNG_SAMPLE = Object.freeze({ bitsPerByte: 8, wideBitDepth: 16, wideSampleBytes: 2, maxByte: 255, paletteChannels: 3, outputChannels: 4, redIndex: 0, greenIndex: 1, blueIndex: 2, alphaIndex: 3, hexadecimalRadix: 16, hexadecimalDigits: 2 });
export const PNG_METHOD = Object.freeze({ deflate: 0, adaptiveFiltering: 0, nonInterlaced: 0 });
