/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ICON_CROP } from "../../../config/settings/application-icon";
import type { Crop } from "../../../config/settings/application-icon";
import { constrainCrop, cropGeometry } from "../../../config/settings/icon-crop";

export function drawIconCrop(canvas: HTMLCanvasElement, bitmap: ImageBitmap | null, crop: Crop): boolean {
  const context = canvas.getContext("2d", { alpha: true });
  if (!context) return false;

  const size = ICON_CROP.size;
  context.clearRect(0, 0, size, size);
  if (!bitmap) return true;

  const { angle, width, height } = cropGeometry(bitmap, crop);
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
