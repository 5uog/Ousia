/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ICON_CROP } from "../config/settings/image/application-icon";
import { GIF_SIGNATURE_LENGTH, GIF_SIGNATURES, GIF_STRUCTURE } from "../constants/gif";

import type { GifMetadata } from "../config/settings/image/application-icon";

export function isGif(bytes: Uint8Array): boolean {
  return bytes.length >= GIF_SIGNATURE_LENGTH && GIF_SIGNATURES.some((signature) => [...signature].every((character, index) => bytes[index] === character.charCodeAt(0)));
}

export function inspectGif(bytes: Uint8Array): GifMetadata | null {
  if (!isGif(bytes) || bytes.length < GIF_STRUCTURE.screen.minimumFileBytes) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint16(GIF_STRUCTURE.screen.widthOffset, true);
  const height = view.getUint16(GIF_STRUCTURE.screen.heightOffset, true);
  if (!width || !height || width * height > ICON_CROP.maxSourcePixels) return null;

  const colorTableSize = (packed: number) => (packed & GIF_STRUCTURE.colorTable.presentMask) === 0 ? 0 : GIF_STRUCTURE.colorTable.bytesPerColor * (2 ** ((packed & GIF_STRUCTURE.colorTable.sizeMask) + 1));
  let offset = GIF_STRUCTURE.screen.bytes + colorTableSize(view.getUint8(GIF_STRUCTURE.screen.packedOffset));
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

    if (marker === GIF_STRUCTURE.marker.trailer) return frameCount > 0 && offset === bytes.length ? { width, height, frameCount } : null;

    if (marker === GIF_STRUCTURE.marker.extension) {
      if (offset >= bytes.length) return null;
      offset += 1;
      if (!skipBlocks()) return null;
      continue;
    }

    if (marker !== GIF_STRUCTURE.marker.image || offset + GIF_STRUCTURE.image.bytes > bytes.length) return null;

    const left = view.getUint16(offset + GIF_STRUCTURE.image.leftOffset, true);
    const top = view.getUint16(offset + GIF_STRUCTURE.image.topOffset, true);
    const frameWidth = view.getUint16(offset + GIF_STRUCTURE.image.widthOffset, true);
    const frameHeight = view.getUint16(offset + GIF_STRUCTURE.image.heightOffset, true);

    if (!frameWidth || !frameHeight || left + frameWidth > width || top + frameHeight > height) return null;

    offset += GIF_STRUCTURE.image.bytes + colorTableSize(view.getUint8(offset + GIF_STRUCTURE.image.packedOffset));
    if (offset >= bytes.length) return null;

    const codeSize = view.getUint8(offset++);
    if (codeSize < GIF_STRUCTURE.lzw.minimumCodeSize || codeSize > GIF_STRUCTURE.lzw.maximumCodeSize || !skipBlocks()) return null;

    frameCount += 1;
  }

  return null;
}
