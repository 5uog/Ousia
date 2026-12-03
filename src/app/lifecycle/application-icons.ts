/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { app, nativeImage } from "electron";
import { join } from "node:path";
import { ICON_DIRECTORY, PRODUCT } from "../../config/app/paths";
import type { NativeImage } from "electron";
import { DEFAULT_ICON, ICON_CROP, MAX_CUSTOM_ICON_BYTES, MAX_PNG_DATA_URL_LENGTH, PNG_DATA_URL_PREFIX, PNG_SIGNATURE } from "../../config/settings/application-icons";
import type { ApplicationIconState, IconAnimation, IconAnimationInput, IconCommand, IconPreview, IconSnapshot } from "../../config/settings/application-icons";
import { inspectGif } from "../../config/settings/gif";
import { constrainCrop } from "../../config/settings/icon-crop";
import { ApplicationFailure } from "../../config/shared/messages/failure";

function invalidIcon(): never {
  throw new ApplicationFailure({ id: "error.app.icon.invalid" });
}

export function defaultApplicationIcon(): NativeImage {
  const image = nativeImage.createFromPath(join(app.getAppPath(), ICON_DIRECTORY, `${PRODUCT.name}.png`));
  if (image.isEmpty()) throw new ApplicationFailure({ id: "error.app.icon" });
  return image;
}

export function decodePng(dataUrl: string): NativeImage {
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

function validateAnimation(input: IconAnimationInput): IconAnimation {
  const metadata = inspectGif(new Uint8Array(input.data));
  if (!metadata || input.frame >= metadata.frameCount) invalidIcon();
  const crop = constrainCrop(metadata, input.crop);
  return Object.freeze({ ...input, metadata: Object.freeze(metadata), crop: Object.freeze(crop), playSidebar: input.playSidebar && metadata.frameCount > 1 });
}

export function createApplicationIcons(initial?: IconSnapshot, persist?: (value: IconSnapshot) => void) {
  let state: ApplicationIconState = initial?.state ?? DEFAULT_ICON;
  let preview: IconPreview | null = initial?.preview ?? null;
  let custom: NativeImage | null = preview ? decodePng(preview.pngDataUrl) : null;
  if (preview?.animation) preview = Object.freeze({ ...preview, animation: validateAnimation(preview.animation) });

  return {
    snapshot: () => state,
    image: () => state.selection === "custom" ? custom : null,
    preview: () => preview,
    change(command: IconCommand): boolean {
      if (command.action === "select") {
        if (command.selection === "custom" && !custom) throw new ApplicationFailure({ id: "error.app.icon.unavailable" });
        if (state.selection === command.selection) return false;
        const next = Object.freeze({ ...state, selection: command.selection });
        persist?.({ state: next, preview });
        state = next;
        return true;
      }
      const next = decodePng(command.pngDataUrl);
      const png = next.toPNG();
      if (!png.length || png.length > MAX_CUSTOM_ICON_BYTES) invalidIcon();
      const pngDataUrl = `${PNG_DATA_URL_PREFIX}${png.toString("base64")}`;
      const animation = command.animation ? validateAnimation(command.animation) : null;
      if (!animation && preview?.animation === null && preview.pngDataUrl === pngDataUrl && state.selection === "custom") return false;
      const revision = state.customRevision + 1;
      const nextPreview = Object.freeze({ revision, pngDataUrl, animation });
      const nextState: ApplicationIconState = Object.freeze({ selection: "custom", customRevision: revision });
      persist?.({ state: nextState, preview: nextPreview });
      custom = next;
      preview = nextPreview;
      state = nextState;
      return true;
    }
  };
}
