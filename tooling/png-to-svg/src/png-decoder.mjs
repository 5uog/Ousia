/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createRequire } from "node:module";
import { inflateSync } from "node:zlib";
import { PNG_COLOR, PNG_FILTER, PNG_SAMPLE, PNG_METHOD } from "../config/profile.mjs";
import { PNG_STRUCTURE } from "../../repository/config/image-formats.mjs";

const require = createRequire(import.meta.url);
const { errorText } = require("../../messages/src/catalog.cjs");

const PNG_SIGNATURE = Buffer.from(PNG_STRUCTURE.signature);

const CHANNELS_BY_COLOR_TYPE = new Map([
  [PNG_COLOR.grayscale, 1],
  [PNG_COLOR.truecolor, 3],
  [PNG_COLOR.indexed, 1],
  [PNG_COLOR.grayscaleAlpha, 2],
  [PNG_COLOR.truecolorAlpha, 4]
]);

const ALLOWED_BIT_DEPTHS = new Map([
  [PNG_COLOR.grayscale, new Set([1, 2, 4, 8, 16])],
  [PNG_COLOR.truecolor, new Set([8, 16])],
  [PNG_COLOR.indexed, new Set([1, 2, 4, 8])],
  [PNG_COLOR.grayscaleAlpha, new Set([8, 16])],
  [PNG_COLOR.truecolorAlpha, new Set([8, 16])]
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
  const rowBytes = Math.ceil((width * channels * bitDepth) / PNG_SAMPLE.bitsPerByte);
  const bytesPerPixel = Math.max(1, Math.ceil((channels * bitDepth) / PNG_SAMPLE.bitsPerByte));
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
      if (filter === PNG_FILTER.none) predictor = 0;
      else if (filter === PNG_FILTER.sub) predictor = left;
      else if (filter === PNG_FILTER.up) predictor = above;
      else if (filter === PNG_FILTER.average) predictor = Math.floor((left + above) / 2);
      else if (filter === PNG_FILTER.paeth) predictor = paethPredictor(left, above, upperLeft);
      else throw new Error(errorText("tooling.png_to_svg.unsupported_png_filter", () => filter));

      current[x] = (filtered[x] + predictor) & PNG_SAMPLE.maxByte;
    }

    rows.push(current);
    previous = current;
  }

  return rows;
}

function sampleAt(row, sampleIndex, bitDepth) {
  if (bitDepth === PNG_SAMPLE.bitsPerByte) return row[sampleIndex];
  if (bitDepth === PNG_SAMPLE.wideBitDepth) return row.readUInt16BE(sampleIndex * PNG_SAMPLE.wideSampleBytes);

  const bitIndex = sampleIndex * bitDepth;
  const byteIndex = Math.floor(bitIndex / PNG_SAMPLE.bitsPerByte);
  const shift = PNG_SAMPLE.bitsPerByte - bitDepth - (bitIndex % PNG_SAMPLE.bitsPerByte);
  return (row[byteIndex] >> shift) & ((1 << bitDepth) - 1);
}

function toByte(sample, bitDepth) {
  if (bitDepth === PNG_SAMPLE.bitsPerByte) return sample;
  if (bitDepth === PNG_SAMPLE.wideBitDepth) return Math.round(sample / ((2 ** PNG_SAMPLE.wideBitDepth - 1) / PNG_SAMPLE.maxByte));

  const maxSample = (1 << bitDepth) - 1;
  return Math.round((sample * PNG_SAMPLE.maxByte) / maxSample);
}

function transparentSample(chunk, colorType) {
  if (!chunk) return null;
  if (colorType === PNG_COLOR.grayscale) {
    assertPng(chunk.length === PNG_SAMPLE.wideSampleBytes, "tooling.png_to_svg.png.grayscale_trns");
    return [chunk.readUInt16BE(0)];
  }

  if (colorType === PNG_COLOR.truecolor) {
    assertPng(chunk.length === PNG_SAMPLE.paletteChannels * PNG_SAMPLE.wideSampleBytes, "tooling.png_to_svg.png.truecolor_trns");
    return [chunk.readUInt16BE(0), chunk.readUInt16BE(PNG_SAMPLE.wideSampleBytes), chunk.readUInt16BE(2 * PNG_SAMPLE.wideSampleBytes)];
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
  assertPng(compression === PNG_METHOD.deflate, "tooling.png_to_svg.png.compression", compression);
  assertPng(filterMethod === PNG_METHOD.adaptiveFiltering, "tooling.png_to_svg.png.filter", filterMethod);
  assertPng(interlace === PNG_METHOD.nonInterlaced, "tooling.png_to_svg.png.interlace");

  const compressedParts = chunks.filter((chunk) => chunk.type === PNG_STRUCTURE.types.data).map((chunk) => chunk.data);
  assertPng(compressedParts.length > 0, "tooling.png_to_svg.png.idat");
  const rows = unfilterScanlines(inflateSync(Buffer.concat(compressedParts)), width, height, channels, bitDepth);

  const paletteChunk = chunks.find((chunk) => chunk.type === PNG_STRUCTURE.types.palette)?.data || null;
  const transparencyChunk = chunks.find((chunk) => chunk.type === PNG_STRUCTURE.types.transparency)?.data || null;
  const transparent = transparentSample(transparencyChunk, colorType);
  let palette = null;
  if (colorType === PNG_COLOR.indexed) {
    assertPng(paletteChunk && paletteChunk.length > 0 && paletteChunk.length % PNG_SAMPLE.paletteChannels === 0, "tooling.png_to_svg.png.plte");
    palette = [];

    for (let offset = 0; offset < paletteChunk.length; offset += PNG_SAMPLE.paletteChannels) {
      palette.push([paletteChunk[offset], paletteChunk[offset + 1], paletteChunk[offset + 2], transparencyChunk?.[offset / PNG_SAMPLE.paletteChannels] ?? PNG_SAMPLE.maxByte]);
    }
  }

  const pixels = new Uint8Array(width * height * PNG_SAMPLE.outputChannels);
  let outputOffset = 0;

  for (const row of rows) {
    for (let x = 0; x < width; x += 1) {
      const base = x * channels;
      let red;
      let green;
      let blue;
      /** @type {number} */
      let alpha = PNG_SAMPLE.maxByte;

      if (colorType === PNG_COLOR.grayscale) {
        const graySample = sampleAt(row, base, bitDepth);
        red = green = blue = toByte(graySample, bitDepth);
        if (transparent && graySample === transparent[0]) alpha = 0;
      } else if (colorType === PNG_COLOR.truecolor) {
        const redSample = sampleAt(row, base, bitDepth);
        const greenSample = sampleAt(row, base + 1, bitDepth);
        const blueSample = sampleAt(row, base + 2, bitDepth);
        red = toByte(redSample, bitDepth);
        green = toByte(greenSample, bitDepth);
        blue = toByte(blueSample, bitDepth);
        if (transparent && redSample === transparent[0] && greenSample === transparent[1] && blueSample === transparent[2])
          alpha = 0;
      } else if (colorType === PNG_COLOR.indexed) {
        const index = sampleAt(row, base, bitDepth);
        assertPng(index < palette.length, "tooling.png_to_svg.png.palette", index);
        [red, green, blue, alpha] = palette[index];
      } else if (colorType === PNG_COLOR.grayscaleAlpha) {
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
      pixels[outputOffset + PNG_SAMPLE.alphaIndex] = alpha;
      outputOffset += PNG_SAMPLE.outputChannels;
    }
  }

  return Object.freeze({ width, height, pixels });
}
