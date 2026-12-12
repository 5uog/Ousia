/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { app, nativeImage } from "electron";
import { join } from "node:path";
import { ICON_DIRECTORY, PRODUCT } from "../../config/app/paths";
import type { NativeImage } from "electron";
import { ICON_CROP, MAX_CUSTOM_ICON_BYTES } from "../../config/settings/image/application-icon";
import { PNG_DATA_URL_PREFIX, PNG_SIGNATURE, PNG_STRUCTURE } from "../../constants/png";
import { isPngDataUrl } from "../../config/settings/image/icon-validation";
import { ApplicationFailure } from "../../config/shared/messages/failure";

export function invalidIcon(): never {
  throw new ApplicationFailure({ id: "error.app.icon.invalid" });
}

export function defaultApplicationIcon(): NativeImage {
  const image = nativeImage.createFromPath(join(app.getAppPath(), ICON_DIRECTORY, `${PRODUCT.name}.png`));
  if (image.isEmpty()) throw new ApplicationFailure({ id: "error.app.icon" });
  return image;
}

export function decodePng(dataUrl: string): NativeImage {
  if (!isPngDataUrl(dataUrl)) invalidIcon();

  const encoded = dataUrl.slice(PNG_DATA_URL_PREFIX.length);
  const buffer = Buffer.from(encoded, "base64");
  const signature = Buffer.from(PNG_SIGNATURE);

  if (buffer.length < PNG_STRUCTURE.minimumBytes || buffer.length > MAX_CUSTOM_ICON_BYTES || buffer.toString("base64") !== encoded || !buffer.subarray(0, signature.length).equals(signature)) invalidIcon();

  let offset = signature.length;
  let header = false;
  let imageData = false;
  let end = false;

  while (offset + PNG_STRUCTURE.chunkOverhead <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("ascii", offset + PNG_STRUCTURE.chunk.lengthBytes, offset + PNG_STRUCTURE.chunkHeaderBytes);
    const start = offset + PNG_STRUCTURE.chunkHeaderBytes;
    const next = start + length + PNG_STRUCTURE.chunk.crcBytes;

    if (next > buffer.length) invalidIcon();

    if (!header) {
      if (type !== PNG_STRUCTURE.header.type || length !== PNG_STRUCTURE.header.bytes || buffer.readUInt32BE(start + PNG_STRUCTURE.header.widthOffset) !== ICON_CROP.size || buffer.readUInt32BE(start + PNG_STRUCTURE.header.heightOffset) !== ICON_CROP.size) invalidIcon();
      header = true;
    } else if (type === PNG_STRUCTURE.header.type) invalidIcon();

    if (type === PNG_STRUCTURE.types.data) imageData = true;
    if (type === PNG_STRUCTURE.types.end) {
      if (length !== 0 || next !== buffer.length) invalidIcon();
      end = true;
      break;
    }

    offset = next;
  }

  if (!header || !imageData || !end) invalidIcon();

  const image = nativeImage.createFromBuffer(buffer);
  const { width, height } = image.getSize();
  if (image.isEmpty() || width !== ICON_CROP.size || height !== ICON_CROP.size) invalidIcon();

  return image;
}
