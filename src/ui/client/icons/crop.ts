/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PERCENT_FACTOR } from "../../../config/shared/units";

import { ICON_CROP } from "../../../config/settings/image/application-icon";
import type { Crop } from "../../../config/settings/image/application-icon";
import { constrainCrop, cropGeometry, ICON_CROP_TARGET } from "../../../config/settings/image/icon-crop";

export function animatedIconStyle(bitmap: Parameters<typeof cropGeometry>[0], crop: Readonly<Crop>) {
  const { width, height } = cropGeometry(bitmap, crop);
  const percent = (value: number) => `${PERCENT_FACTOR * value / ICON_CROP.size}%`;

  return { width: percent(width), height: percent(height), left: percent(ICON_CROP.size / 2 + crop.offsetX), top: percent(ICON_CROP.size / 2 + crop.offsetY), transform: `translate(-50%, -50%) rotate(${crop.rotation}deg)` };
}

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
