/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { WINDOW } from "../app/window";
import { SETTING_KEYS } from "../storage/paths";
import { exactRecord } from "../shared/validation";
import type { SettingCodec } from "./definition";

export type WindowPosition = Readonly<{ x: number; y: number }>;
export type WindowSize = Readonly<{ width: number; height: number }>;
export type WindowRectangle = WindowPosition & WindowSize;
export const DEFAULT_WINDOW_SIZE: WindowSize = Object.freeze({ width: WINDOW.width, height: WINDOW.height });

export function isDefaultWindowSize(value: unknown): value is WindowSize {
  return isWindowSize(value) && value.width >= WINDOW.minWidth && value.height >= WINDOW.minHeight;
}

export type WindowGeometry = Readonly<{
  position: WindowPosition | null;
  size: WindowSize | null
}>;

export function isWindowPosition(value: unknown): value is WindowPosition {
  return exactRecord(value, ["x", "y"]) && typeof value.x === "number" && Number.isSafeInteger(value.x) && typeof value.y === "number" && Number.isSafeInteger(value.y);
}

export function isWindowSize(value: unknown): value is WindowSize {
  return exactRecord(value, ["width", "height"]) && typeof value.width === "number" && Number.isSafeInteger(value.width) && value.width > 0 && typeof value.height === "number" && Number.isSafeInteger(value.height) && value.height > 0;
}

function isWindowGeometry(value: unknown): value is WindowGeometry {
  return exactRecord(value, ["position", "size"]) && (value.position === null || isWindowPosition(value.position)) && (value.size === null || isWindowSize(value.size));
}

export const WINDOW_GEOMETRY: SettingCodec<WindowGeometry> = Object.freeze({
  key: SETTING_KEYS.windowGeometry,
  defaultValue: { position: null, size: null },
  validate: isWindowGeometry,
  restore: (value) => {
    const restored = exactRecord(value, ["position"]) ? { ...value, size: null } : value;
    return isWindowGeometry(restored) ? { ok: true, value: restored } : { ok: false };
  }
});

export function fitWindowGeometry(area: WindowRectangle, size: WindowSize, position: WindowPosition | null) {
  const minWidth = Math.min(WINDOW.minWidth, area.width);
  const minHeight = Math.min(WINDOW.minHeight, area.height);
  const width = Math.max(minWidth, Math.min(size.width, area.width));
  const height = Math.max(minHeight, Math.min(size.height, area.height));
  const x = position ? Math.max(area.x, Math.min(position.x, area.x + area.width - width)) : area.x + Math.floor((area.width - width) / 2);
  const y = position ? Math.max(area.y, Math.min(position.y, area.y + area.height - height)) : area.y + Math.floor((area.height - height) / 2);
  return { x, y, width, height, minWidth, minHeight };
}
