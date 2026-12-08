/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ICON_CROP } from "./application-icon";
import type { Crop } from "./application-icon";
import { exactRecord } from "../../shared/validation";

export type ImageDimensions = Readonly<{
  width: number;
  height: number
}>;

export const INITIAL_CROP: Readonly<Crop> = Object.freeze({ zoom: ICON_CROP.zoomMin, rotation: 0, offsetX: 0, offsetY: 0 });

export const ICON_CROP_TARGET: ImageDimensions = Object.freeze({ width: ICON_CROP.size, height: ICON_CROP.size });

export function cropGeometry(bitmap: ImageDimensions, crop: Readonly<Crop>, target: ImageDimensions = ICON_CROP_TARGET) {
  const angle = crop.rotation * Math.PI / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  const extent = target.width * Math.abs(cos) + target.height * Math.abs(sin);
  const extentY = target.width * Math.abs(sin) + target.height * Math.abs(cos);
  const scale = Math.max(extent / bitmap.width, extentY / bitmap.height) * crop.zoom;
  return { angle, cos, sin, extent, extentY, width: bitmap.width * scale, height: bitmap.height * scale };
}

export function constrainCrop(bitmap: ImageDimensions, crop: Readonly<Crop>, target: ImageDimensions = ICON_CROP_TARGET): Crop {
  const { cos, sin, extent, extentY, width, height } = cropGeometry(bitmap, crop, target);
  const limitX = Math.max(0, (width - extent) / 2);
  const limitY = Math.max(0, (height - extentY) / 2);
  const localX = cos * crop.offsetX + sin * crop.offsetY;
  const localY = -sin * crop.offsetX + cos * crop.offsetY;
  const x = Math.max(-limitX, Math.min(limitX, localX));
  const y = Math.max(-limitY, Math.min(limitY, localY));
  return { ...crop, offsetX: cos * x - sin * y, offsetY: sin * x + cos * y };
}

export function isCrop(value: unknown): value is Crop {
  if (!exactRecord(value, ["zoom", "rotation", "offsetX", "offsetY"])) return false;

  return typeof value.zoom === "number" && Number.isFinite(value.zoom) && value.zoom >= ICON_CROP.zoomMin && value.zoom <= ICON_CROP.zoomMax && typeof value.rotation === "number" && Number.isFinite(value.rotation) && value.rotation >= ICON_CROP.rotationMin && value.rotation <= ICON_CROP.rotationMax && typeof value.offsetX === "number" && Number.isFinite(value.offsetX) && typeof value.offsetY === "number" && Number.isFinite(value.offsetY);
}
