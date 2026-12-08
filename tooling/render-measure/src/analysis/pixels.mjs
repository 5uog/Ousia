/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { PNG_STRUCTURE } from "../../../repository/config/image-formats.mjs";
import { decodePng } from "../../../png-to-svg/src/png-decoder.mjs";
import { PNG_COLOR, PNG_SAMPLE } from "../../../png-to-svg/config/profile.mjs";
import { CAPTURE } from "../../config/contract.mjs";
import { ANALYSIS } from "../../config/analysis.mjs";

function colorMetadata(bytes) {
  const metadata = {};
  for (let offset = PNG_STRUCTURE.signature.length; offset + PNG_STRUCTURE.chunkOverhead <= bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString("ascii", offset + PNG_STRUCTURE.chunk.lengthBytes, offset + PNG_STRUCTURE.chunkHeaderBytes);
    const data = bytes.subarray(offset + PNG_STRUCTURE.chunkHeaderBytes, offset + PNG_STRUCTURE.chunkHeaderBytes + length);
    if (ANALYSIS.colorChunks.includes(type)) metadata[type] = data.toString("base64");
    if (type === PNG_STRUCTURE.header.type) metadata.bitDepth = data[PNG_STRUCTURE.header.bitDepthOffset];
    offset += PNG_STRUCTURE.chunkOverhead + length;
    if (type === PNG_STRUCTURE.types.end) break;
  }
  return metadata;
}

function chunk(type, data) {
  const typeBytes = Buffer.from(type, "ascii");
  const length = Buffer.alloc(PNG_STRUCTURE.chunk.lengthBytes), crc = Buffer.alloc(PNG_STRUCTURE.chunk.crcBytes);
  length.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])));
  return Buffer.concat([length, typeBytes, data, crc]);
}

function differencePng(width, height, pixels) {
  const header = Buffer.alloc(PNG_STRUCTURE.header.bytes);
  header.writeUInt32BE(width, PNG_STRUCTURE.header.widthOffset);
  header.writeUInt32BE(height, PNG_STRUCTURE.header.heightOffset);
  header[PNG_STRUCTURE.header.bitDepthOffset] = PNG_SAMPLE.bitsPerByte;
  header[PNG_STRUCTURE.header.colorTypeOffset] = PNG_COLOR.truecolorAlpha;
  const stride = width * ANALYSIS.differenceChannels;
  const rows = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y += 1) pixels.copy(rows, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  return Buffer.concat([Buffer.from(PNG_STRUCTURE.signature), chunk(PNG_STRUCTURE.header.type, header), chunk(PNG_STRUCTURE.types.data, deflateSync(rows)), chunk(PNG_STRUCTURE.types.end, Buffer.alloc(0))]);
}

export function comparePixels(baselineDirectory, candidateDirectory) {
  const baselineBytes = readFileSync(join(baselineDirectory, CAPTURE.screenshot)), candidateBytes = readFileSync(join(candidateDirectory, CAPTURE.screenshot));
  const baselineColor = colorMetadata(baselineBytes), candidateColor = colorMetadata(candidateBytes);
  const baseline = decodePng(baselineBytes), candidate = decodePng(candidateBytes);
  if (baseline.width !== candidate.width || baseline.height !== candidate.height) return {
    state: "different-dimensions",
    baseline: { width: baseline.width, height: baseline.height },
    candidate: { width: candidate.width, height: candidate.height }
  };
  if (baselineColor.bitDepth !== PNG_SAMPLE.bitsPerByte || candidateColor.bitDepth !== PNG_SAMPLE.bitsPerByte) return { state: "unsupported-sample-depth", baselineColor, candidateColor };
  const { width, height } = baseline;
  const count = width * height;
  const diff = Buffer.alloc(count * ANALYSIS.differenceChannels);
  const sums = Array(ANALYSIS.differenceChannels).fill(0), maxima = Array(ANALYSIS.differenceChannels).fill(0);
  let changed = 0, left = width, right = -1, top = height, bottom = -1;
  for (let index = 0; index < count; index += 1) {
    const offset = index * ANALYSIS.differenceChannels;
    const values = Array.from({ length: ANALYSIS.differenceChannels }, (_, channel) => Math.abs(baseline.pixels[offset + channel] - candidate.pixels[offset + channel]));
    for (const [channel, value] of values.entries()) {
      sums[channel] += value;
      maxima[channel] = Math.max(maxima[channel], value);
    }
    if (values.some(Boolean)) {
      changed += 1;
      const x = index % width, y = Math.floor(index / width);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    for (let channel = 0; channel < PNG_SAMPLE.alphaIndex; channel += 1) diff[offset + channel] = Math.max(values[channel], values[PNG_SAMPLE.alphaIndex]);
    diff[offset + PNG_SAMPLE.alphaIndex] = PNG_SAMPLE.maxByte;
  }
  writeFileSync(join(candidateDirectory, ANALYSIS.difference), differencePng(width, height, diff));
  return { state: "diagnostic-only", width, height, format: "decoded RGBA8", baselineColor, candidateColor, colorMetadataEqual: JSON.stringify(baselineColor) === JSON.stringify(candidateColor), pixels: count, changed, fraction: changed / count, meanAbsoluteRgba: sums.map((sum) => sum / count), maxAbsoluteRgba: maxima, boundingRectanglePx: changed ? { x: left, y: top, width: right - left + 1, height: bottom - top + 1 } : null, difference: ANALYSIS.difference, differenceEncoding: "opaque RGB absolute difference, alpha difference propagated to all RGB channels", tolerance: 0, verifiedSameFrame: false };
}
