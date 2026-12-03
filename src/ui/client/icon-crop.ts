/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ICON_CROP } from "../../config/settings/application-icons";

export type Crop = {
  zoom: number;
  rotation: number;
  offsetX: number;
  offsetY: number
};
export const INITIAL_CROP: Readonly<Crop> = Object.freeze({ zoom: ICON_CROP.zoomMin, rotation: 0, offsetX: 0, offsetY: 0 });

function geometry(bitmap: ImageBitmap, crop: Crop) {
  const angle = crop.rotation * Math.PI / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const extent = ICON_CROP.size * (Math.abs(cos) + Math.abs(sin));
  const scale = Math.max(extent / bitmap.width, extent / bitmap.height) * crop.zoom;
  return { angle, cos, sin, extent, width: bitmap.width * scale, height: bitmap.height * scale };
}

export function constrainCrop(bitmap: ImageBitmap, crop: Crop): Crop {
  const { cos, sin, extent, width, height } = geometry(bitmap, crop);
  const limitX = Math.max(0, (width - extent) / 2);
  const limitY = Math.max(0, (height - extent) / 2);
  const localX = cos * crop.offsetX + sin * crop.offsetY;
  const localY = -sin * crop.offsetX + cos * crop.offsetY;
  const x = Math.max(-limitX, Math.min(limitX, localX));
  const y = Math.max(-limitY, Math.min(limitY, localY));
  return { ...crop, offsetX: cos * x - sin * y, offsetY: sin * x + cos * y };
}

export function drawIconCrop(canvas: HTMLCanvasElement, bitmap: ImageBitmap | null, crop: Crop): boolean {
  const context = canvas.getContext("2d", { alpha: true });
  if (!context) return false;
  const size = ICON_CROP.size;
  context.clearRect(0, 0, size, size);
  if (!bitmap) return true;
  const { angle, width, height } = geometry(bitmap, crop);
  const { offsetX, offsetY } = constrainCrop(bitmap, crop);
  context.save();
  context.translate(size / 2 + offsetX, size / 2 + offsetY);
  context.rotate(angle);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, -width / 2, -height / 2, width, height);
  context.restore();
  return true;
}
