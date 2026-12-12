/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_ICON, GIF_LIMITS, ICON_CHOICES, MAX_PNG_DATA_URL_LENGTH } from "./application-icon";
import { PNG_DATA_URL_PREFIX } from "../../../constants/png";
import type { ApplicationIconState, IconAnimationDescriptor, IconAnimationSettings, IconChoice } from "./application-icon";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import { isCrop } from "./icon-crop";

export function isIconChoice(value: unknown): value is IconChoice {
  return ICON_CHOICES.some((choice) => choice === value);
}

export function isIconState(value: unknown): value is ApplicationIconState {
  return exactRecord(value, ["selection", "customRevision"]) && isIconChoice(value.selection) && isNonnegativeInteger(value.customRevision) && (value.customRevision !== DEFAULT_ICON.customRevision || value.selection === DEFAULT_ICON.selection);
}

export function isPngDataUrl(value: unknown): value is string {
  return typeof value === "string" && value.length <= MAX_PNG_DATA_URL_LENGTH && value.startsWith(PNG_DATA_URL_PREFIX);
}

export function isAnimationSettings(value: unknown): value is IconAnimationSettings {
  return exactRecord(value, ["name", "frame", "crop", "playSidebar"]) && typeof value.name === "string" && value.name.length > 0 && value.name.length <= GIF_LIMITS.maxNameLength && isNonnegativeInteger(value.frame) && isCrop(value.crop) && typeof value.playSidebar === "boolean";
}

export function isAnimationDescriptor(value: unknown): value is IconAnimationDescriptor {
  if (!exactRecord(value, ["byteLength", "name", "frame", "crop", "playSidebar"])) return false;

  const { byteLength, ...settings } = value;
  return isNonnegativeInteger(byteLength) && byteLength > 0 && isAnimationSettings(settings);
}
