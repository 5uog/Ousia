/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { nativeImage } from "electron";
import type { NativeImage } from "electron";
import { DEFAULT_ICON, ICON_CROP, MAX_CUSTOM_ICON_BYTES, MAX_PNG_DATA_URL_LENGTH, PNG_DATA_URL_PREFIX, PNG_SIGNATURE } from "../../config/settings/application-icons";
import type { ApplicationIconState, IconCommand } from "../../config/settings/application-icons";
import { ApplicationFailure } from "../../config/shared/messages/failure";

function invalidIcon(): never {
  throw new ApplicationFailure({ id: "error.app.icon.invalid" });
}

function decodePng(dataUrl: string): NativeImage {
  if (!dataUrl.startsWith(PNG_DATA_URL_PREFIX) || dataUrl.length > MAX_PNG_DATA_URL_LENGTH) invalidIcon();
  const encoded = dataUrl.slice(PNG_DATA_URL_PREFIX.length);
  const buffer = Buffer.from(encoded, "base64");
  const signature = Buffer.from(PNG_SIGNATURE);
  if (buffer.length < 45 || buffer.length > MAX_CUSTOM_ICON_BYTES || buffer.toString("base64") !== encoded || !buffer.subarray(0, signature.length).equals(signature)) invalidIcon();
  let offset = signature.length;
  let header = false;
  let imageData = false;
  let end = false;
  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    const start = offset + 8;
    const next = start + length + 4;
    if (next > buffer.length) invalidIcon();
    if (!header) {
      if (type !== "IHDR" || length !== 13 || buffer.readUInt32BE(start) !== ICON_CROP.size || buffer.readUInt32BE(start + 4) !== ICON_CROP.size) invalidIcon();
      header = true;
    } else if (type === "IHDR") invalidIcon();
    if (type === "IDAT") imageData = true;
    if (type === "IEND") {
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

export function createApplicationIcons() {
  let state: ApplicationIconState = DEFAULT_ICON;
  let custom: NativeImage | null = null;
  let preview: string | null = null;

  return {
    snapshot: () => state,
    image: () => state.selection === "custom" ? custom : null,
    preview: () => preview,
    change(command: IconCommand): boolean {
      if (command.action === "select") {
        if (command.selection === "custom" && !custom) throw new ApplicationFailure({ id: "error.app.icon.unavailable" });
        if (state.selection === command.selection) return false;
        state = Object.freeze({ ...state, selection: command.selection });
        return true;
      }
      const next = decodePng(command.pngDataUrl);
      const png = next.toPNG();
      if (!png.length || png.length > MAX_CUSTOM_ICON_BYTES) invalidIcon();
      const nextPreview = `${PNG_DATA_URL_PREFIX}${png.toString("base64")}`;
      if (preview === nextPreview && state.selection === "custom") return false;
      custom = next;
      preview = nextPreview;
      state = Object.freeze({ selection: "custom", customRevision: state.customRevision + 1 });
      return true;
    }
  };
}
