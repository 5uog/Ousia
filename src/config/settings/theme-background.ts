/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ICON_CROP, PNG_SIGNATURE, PNG_STRUCTURE } from "./application-icon";
import { FILE_ID_PATTERN } from "../storage/contract";
import { exactRecord, isNonnegativeInteger } from "../shared/validation";
import { BACKGROUND_VISUAL_KEYS, isThemeVisualValue } from "./theme-visuals";
import type { ThemeVisuals } from "./theme-visuals";

export const THEME_IMAGE_LIMITS = Object.freeze({ bytes: ICON_CROP.maxSourceBytes, pixels: ICON_CROP.maxSourcePixels });
export const THEME_BACKGROUND_PROPERTY = "--theme-background-image";
export const BACKGROUND_MODES = ["cover", "contain", "center", "repeat"] as const;
export type BackgroundMode = (typeof BACKGROUND_MODES)[number];
export const DEFAULT_BACKGROUND_MODE: BackgroundMode = "cover";
export const BACKGROUND_MODE_PROPERTIES = { size: "--theme-background-size", repeat: "--theme-background-repeat" } as const;

export function isBackgroundMode(value: unknown): value is BackgroundMode {
  return BACKGROUND_MODES.some((mode) => mode === value);
}

export type ThemeBackground = string | null;
export const KEEP_THEME_BACKGROUND = "retain";
export type ThemeBackgroundEdit = Readonly<{
  data: ArrayBuffer | null | typeof KEEP_THEME_BACKGROUND;
  backgroundMode: BackgroundMode;
  visuals: Pick<ThemeVisuals, (typeof BACKGROUND_VISUAL_KEYS)[number]>
}>;
export type ThemeBackgroundChange = ThemeBackgroundEdit & Readonly<{
  expectedRevision: number
}>;
export type ThemeBackgroundAsset = Readonly<{
  id: string;
  data: ArrayBuffer
}>;

export function isThemeBackground(value: unknown): value is ThemeBackground {
  return value === null || (typeof value === "string" && FILE_ID_PATTERN.test(value));
}

export function isThemeBackgroundChange(value: unknown): value is ThemeBackgroundChange {
  if (!exactRecord(value, ["expectedRevision", "data", "backgroundMode", "visuals"]) || !isNonnegativeInteger(value.expectedRevision) || !isBackgroundMode(value.backgroundMode)) return false;
  const { data, visuals } = value;
  return (data === KEEP_THEME_BACKGROUND || data === null || (data instanceof ArrayBuffer && data.byteLength > 0 && data.byteLength <= THEME_IMAGE_LIMITS.bytes)) && exactRecord(visuals, BACKGROUND_VISUAL_KEYS) && BACKGROUND_VISUAL_KEYS.every((key) => isThemeVisualValue(key, visuals[key]));
}

export function themeImageDimensions(data: ArrayBuffer): Readonly<{
  width: number;
  height: number
}> | null {
  if (data.byteLength < PNG_STRUCTURE.minimumBytes || data.byteLength > THEME_IMAGE_LIMITS.bytes) return null;
  const bytes = new Uint8Array(data);
  const view = new DataView(data);
  if (!PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) return null;

  const header = PNG_SIGNATURE.length + PNG_STRUCTURE.chunkHeaderBytes;
  if (view.getUint32(PNG_SIGNATURE.length) !== PNG_STRUCTURE.header.bytes || String.fromCharCode(...bytes.subarray(PNG_SIGNATURE.length + PNG_STRUCTURE.chunk.lengthBytes, header)) !== PNG_STRUCTURE.header.type) return null;
  const width = view.getUint32(header + PNG_STRUCTURE.header.widthOffset);
  const height = view.getUint32(header + PNG_STRUCTURE.header.heightOffset);
  return width > 0 && height > 0 && width * height <= THEME_IMAGE_LIMITS.pixels ? { width, height } : null;
}
