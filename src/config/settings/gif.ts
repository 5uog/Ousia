/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { GIF_LIMITS, ICON_CROP } from "./application-icons";

export type GifMetadata = Readonly<{
  width: number;
  height: number;
  frameCount: number
}>;

export function isGif(bytes: Uint8Array): boolean {
  return bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38 && (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61;
}

export function inspectGif(bytes: Uint8Array): GifMetadata | null {
  if (!isGif(bytes) || bytes.length < 14 || bytes.length > GIF_LIMITS.maxSourceBytes) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  if (!width || !height || width * height > ICON_CROP.maxSourcePixels) return null;
  const colorTableSize = (packed: number) => (packed & 0x80) === 0 ? 0 : 3 * (2 ** ((packed & 7) + 1));
  let offset = 13 + colorTableSize(view.getUint8(10));
  let frameCount = 0;
  function skipBlocks(): boolean {
    while (offset < bytes.length) {
      const size = view.getUint8(offset++);
      if (size === 0) return true;
      offset += size;
    }
    return false;
  }
  while (offset < bytes.length) {
    const marker = view.getUint8(offset++);
    if (marker === 0x3b) return frameCount > 0 && offset === bytes.length ? { width, height, frameCount } : null;
    if (marker === 0x21) {
      if (offset >= bytes.length) return null;
      offset += 1;
      if (!skipBlocks()) return null;
      continue;
    }
    if (marker !== 0x2c || offset + 9 > bytes.length) return null;
    const left = view.getUint16(offset, true);
    const top = view.getUint16(offset + 2, true);
    const frameWidth = view.getUint16(offset + 4, true);
    const frameHeight = view.getUint16(offset + 6, true);
    if (!frameWidth || !frameHeight || left + frameWidth > width || top + frameHeight > height) return null;
    offset += 9 + colorTableSize(view.getUint8(offset + 8));
    if (offset >= bytes.length) return null;
    const codeSize = view.getUint8(offset++);
    if (codeSize < 2 || codeSize > 8 || !skipBlocks()) return null;
    frameCount += 1;
  }
  return null;
}
