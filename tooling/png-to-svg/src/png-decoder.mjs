/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createRequire } from "node:module";
import { inflateSync } from "node:zlib";
import { PNG_STRUCTURE } from "../../repository/config/image-formats.mjs";

const require = createRequire(import.meta.url);
const { errorText } = require("../../messages/src/catalog.cjs");

const PNG_SIGNATURE = Buffer.from(PNG_STRUCTURE.signature);

const CHANNELS_BY_COLOR_TYPE = new Map([
  [0, 1],
  [2, 3],
  [3, 1],
  [4, 2],
  [6, 4]
]);

const ALLOWED_BIT_DEPTHS = new Map([
  [0, new Set([1, 2, 4, 8, 16])],
  [2, new Set([8, 16])],
  [3, new Set([1, 2, 4, 8])],
  [4, new Set([8, 16])],
  [6, new Set([8, 16])]
]);

function assertPng(condition, id, ...values) {
  if (!condition) throw new Error(errorText("tooling.png_to_svg.invalid_png", () => errorText(id, ...values)));
}

function parseChunks(bytes) {
  assertPng(bytes.length >= PNG_SIGNATURE.length && bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE), "tooling.png_to_svg.png.signature");

  const chunks = [];
  let offset = PNG_SIGNATURE.length;

  while (offset < bytes.length) {
    assertPng(offset + PNG_STRUCTURE.chunkOverhead <= bytes.length, "tooling.png_to_svg.png.chunk_header");
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString("ascii", offset + PNG_STRUCTURE.chunk.lengthBytes, offset + PNG_STRUCTURE.chunkHeaderBytes);
    const dataStart = offset + PNG_STRUCTURE.chunkHeaderBytes;
    const dataEnd = dataStart + length;
    const nextOffset = dataEnd + PNG_STRUCTURE.chunk.crcBytes;

    assertPng(nextOffset <= bytes.length, "tooling.png_to_svg.png.chunk", type);
    chunks.push({ type, data: bytes.subarray(dataStart, dataEnd) });
    offset = nextOffset;
    if (type === PNG_STRUCTURE.types.end) break;
  }

  return chunks;
}

function paethPredictor(left, above, upperLeft) {
  const prediction = left + above - upperLeft;
  const leftDistance = Math.abs(prediction - left);
  const aboveDistance = Math.abs(prediction - above);
  const upperLeftDistance = Math.abs(prediction - upperLeft);
  if (leftDistance <= aboveDistance && leftDistance <= upperLeftDistance) return left;
  if (aboveDistance <= upperLeftDistance) return above;
  return upperLeft;
}

function unfilterScanlines(raw, width, height, channels, bitDepth) {
  const rowBytes = Math.ceil((width * channels * bitDepth) / 8);
  const bytesPerPixel = Math.max(1, Math.ceil((channels * bitDepth) / 8));
  const expectedBytes = height * (rowBytes + 1);
  assertPng(raw.length === expectedBytes, "tooling.png_to_svg.png.length", raw.length, expectedBytes);

  const rows = [];
  let sourceOffset = 0;
  let previous = Buffer.alloc(rowBytes);

  for (let y = 0; y < height; y += 1) {
    const filter = raw[sourceOffset];
    sourceOffset += 1;
    const filtered = raw.subarray(sourceOffset, sourceOffset + rowBytes);
    sourceOffset += rowBytes;
    const current = Buffer.allocUnsafe(rowBytes);

    for (let x = 0; x < rowBytes; x += 1) {
      const left = x >= bytesPerPixel ? current[x - bytesPerPixel] : 0;
      const above = previous[x];
      const upperLeft = x >= bytesPerPixel ? previous[x - bytesPerPixel] : 0;
      let predictor;
      if (filter === 0) predictor = 0;
      else if (filter === 1) predictor = left;
      else if (filter === 2) predictor = above;
      else if (filter === 3) predictor = Math.floor((left + above) / 2);
      else if (filter === 4) predictor = paethPredictor(left, above, upperLeft);
      else throw new Error(errorText("tooling.png_to_svg.unsupported_png_filter", () => filter));

      current[x] = (filtered[x] + predictor) & 0xff;
    }

    rows.push(current);
    previous = current;
  }

  return rows;
}

function sampleAt(row, sampleIndex, bitDepth) {
  if (bitDepth === 8) return row[sampleIndex];
  if (bitDepth === 16) return row.readUInt16BE(sampleIndex * 2);

  const bitIndex = sampleIndex * bitDepth;
  const byteIndex = Math.floor(bitIndex / 8);
  const shift = 8 - bitDepth - (bitIndex % 8);
  return (row[byteIndex] >> shift) & ((1 << bitDepth) - 1);
}

function toByte(sample, bitDepth) {
  if (bitDepth === 8) return sample;
  if (bitDepth === 16) return Math.round(sample / 257);

  const maxSample = (1 << bitDepth) - 1;
  return Math.round((sample * 255) / maxSample);
}

function transparentSample(chunk, colorType) {
  if (!chunk) return null;
  if (colorType === 0) {
    assertPng(chunk.length === 2, "tooling.png_to_svg.png.grayscale_trns");
    return [chunk.readUInt16BE(0)];
  }

  if (colorType === 2) {
    assertPng(chunk.length === 6, "tooling.png_to_svg.png.truecolor_trns");
    return [chunk.readUInt16BE(0), chunk.readUInt16BE(2), chunk.readUInt16BE(4)];
  }

  return null;
}

export function decodePng(bytes) {
  const chunks = parseChunks(bytes);
  const header = chunks.find((chunk) => chunk.type === PNG_STRUCTURE.header.type)?.data;
  assertPng(header?.length === PNG_STRUCTURE.header.bytes, "tooling.png_to_svg.png.ihdr");

  const width = header.readUInt32BE(PNG_STRUCTURE.header.widthOffset);
  const height = header.readUInt32BE(PNG_STRUCTURE.header.heightOffset);
  const bitDepth = header[PNG_STRUCTURE.header.bitDepthOffset];
  const colorType = header[PNG_STRUCTURE.header.colorTypeOffset];
  const compression = header[PNG_STRUCTURE.header.compressionOffset];
  const filterMethod = header[PNG_STRUCTURE.header.filterOffset];
  const interlace = header[PNG_STRUCTURE.header.interlaceOffset];
  const channels = CHANNELS_BY_COLOR_TYPE.get(colorType);

  assertPng(width > 0 && height > 0, "tooling.png_to_svg.png.dimensions");
  assertPng(channels, "tooling.png_to_svg.png.color", colorType);
  assertPng(ALLOWED_BIT_DEPTHS.get(colorType)?.has(bitDepth), "tooling.png_to_svg.png.depth", bitDepth, colorType);
  assertPng(compression === 0, "tooling.png_to_svg.png.compression", compression);
  assertPng(filterMethod === 0, "tooling.png_to_svg.png.filter", filterMethod);
  assertPng(interlace === 0, "tooling.png_to_svg.png.interlace");

  const compressedParts = chunks.filter((chunk) => chunk.type === PNG_STRUCTURE.types.data).map((chunk) => chunk.data);
  assertPng(compressedParts.length > 0, "tooling.png_to_svg.png.idat");
  const rows = unfilterScanlines(inflateSync(Buffer.concat(compressedParts)), width, height, channels, bitDepth);

  const paletteChunk = chunks.find((chunk) => chunk.type === PNG_STRUCTURE.types.palette)?.data || null;
  const transparencyChunk = chunks.find((chunk) => chunk.type === PNG_STRUCTURE.types.transparency)?.data || null;
  const transparent = transparentSample(transparencyChunk, colorType);
  let palette = null;
  if (colorType === 3) {
    assertPng(paletteChunk && paletteChunk.length > 0 && paletteChunk.length % 3 === 0, "tooling.png_to_svg.png.plte");
    palette = [];

    for (let offset = 0; offset < paletteChunk.length; offset += 3) {
      palette.push([paletteChunk[offset], paletteChunk[offset + 1], paletteChunk[offset + 2], transparencyChunk?.[offset / 3] ?? 255]);
    }
  }

  const pixels = new Uint8Array(width * height * 4);
  let outputOffset = 0;

  for (const row of rows) {
    for (let x = 0; x < width; x += 1) {
      const base = x * channels;
      let red;
      let green;
      let blue;
      let alpha = 255;

      if (colorType === 0) {
        const graySample = sampleAt(row, base, bitDepth);
        red = green = blue = toByte(graySample, bitDepth);
        if (transparent && graySample === transparent[0]) alpha = 0;
      } else if (colorType === 2) {
        const redSample = sampleAt(row, base, bitDepth);
        const greenSample = sampleAt(row, base + 1, bitDepth);
        const blueSample = sampleAt(row, base + 2, bitDepth);
        red = toByte(redSample, bitDepth);
        green = toByte(greenSample, bitDepth);
        blue = toByte(blueSample, bitDepth);
        if (transparent && redSample === transparent[0] && greenSample === transparent[1] && blueSample === transparent[2])
          alpha = 0;
      } else if (colorType === 3) {
        const index = sampleAt(row, base, bitDepth);
        assertPng(index < palette.length, "tooling.png_to_svg.png.palette", index);
        [red, green, blue, alpha] = palette[index];
      } else if (colorType === 4) {
        const graySample = sampleAt(row, base, bitDepth);
        red = green = blue = toByte(graySample, bitDepth);
        alpha = toByte(sampleAt(row, base + 1, bitDepth), bitDepth);
      } else {
        red = toByte(sampleAt(row, base, bitDepth), bitDepth);
        green = toByte(sampleAt(row, base + 1, bitDepth), bitDepth);
        blue = toByte(sampleAt(row, base + 2, bitDepth), bitDepth);
        alpha = toByte(sampleAt(row, base + 3, bitDepth), bitDepth);
      }

      pixels[outputOffset] = red;
      pixels[outputOffset + 1] = green;
      pixels[outputOffset + 2] = blue;
      pixels[outputOffset + 3] = alpha;
      outputOffset += 4;
    }
  }

  return Object.freeze({ width, height, pixels });
}
