/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { Crop } from "../../../config/settings/image/application-icon";
import { constrainCrop, cropGeometry, ICON_CROP_TARGET } from "../../../config/settings/image/icon-crop";

export function drawIconCrop(canvas: HTMLCanvasElement, bitmap: ImageBitmap | null, crop: Readonly<Crop>, target = ICON_CROP_TARGET): boolean {
  const context = canvas.getContext("2d", { alpha: true });
  if (!context) return false;

  context.clearRect(0, 0, canvas.width, canvas.height);
  if (!bitmap) return true;

  const { angle, width, height } = cropGeometry(bitmap, crop, target);
  const { offsetX, offsetY } = constrainCrop(bitmap, crop, target);

  context.save();
  context.scale(canvas.width / target.width, canvas.height / target.height);
  context.translate(target.width / 2 + offsetX, target.height / 2 + offsetY);
  context.rotate(angle);

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, -width / 2, -height / 2, width, height);
  context.restore();
  return true;
}
