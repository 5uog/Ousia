/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { WINDOW } from "../../app/desktop/window";
import { SETTING_KEYS } from "../../storage/paths";
import { exactRecord } from "../../shared/validation";
import type { SettingCodec } from "../definition";

export type WindowPosition = Readonly<{
  x: number;
  y: number
}>;
export type WindowSize = Readonly<{
  width: number;
  height: number
}>;
export type WindowRectangle = WindowPosition & WindowSize;
export const WINDOW_SIZE_INPUT = Object.freeze({ minimum: 1, step: 1 });
export const DEFAULT_WINDOW_SIZE: WindowSize = Object.freeze({ width: WINDOW.width, height: WINDOW.height });

export function isDefaultWindowSize(value: unknown): value is WindowSize {
  return isWindowSize(value) && value.width >= WINDOW.minWidth && value.height >= WINDOW.minHeight;
}

export const DISPLAY_MODES = ["primary", "previous"] as const;
export type DisplayPreference = (typeof DISPLAY_MODES)[number] | number;
export type DisplayOption = Readonly<{
  id: number;
  label: string;
  workArea: WindowRectangle;
  scaleFactor: number
}>;
export const DEFAULT_DISPLAY: DisplayPreference = "previous";

export function isDisplayPreference(value: unknown): value is DisplayPreference {
  return DISPLAY_MODES.some((mode) => value === mode) || (typeof value === "number" && Number.isSafeInteger(value));
}

export function resolveDisplay(preference: DisplayPreference, previous: number | null, primary: DisplayOption, displays: readonly DisplayOption[]): DisplayOption {
  const id = preference === "previous" ? previous : preference === "primary" ? primary.id : preference;
  return displays.find((display) => display.id === id) ?? primary;
}

export type WindowGeometry = Readonly<{
  position: WindowPosition | null;
  size: WindowSize | null;
  displayId: number | null
}>;

export function sameWindowGeometry(left: WindowGeometry, right: WindowGeometry): boolean {
  return left.displayId === right.displayId && (left.position === right.position || (left.position !== null && right.position !== null && left.position.x === right.position.x && left.position.y === right.position.y)) && (left.size === right.size || (left.size !== null && right.size !== null && left.size.width === right.size.width && left.size.height === right.size.height));
}

export function isWindowPosition(value: unknown): value is WindowPosition {
  return exactRecord(value, ["x", "y"]) && typeof value.x === "number" && Number.isSafeInteger(value.x) && typeof value.y === "number" && Number.isSafeInteger(value.y);
}

export function isWindowSize(value: unknown): value is WindowSize {
  return exactRecord(value, ["width", "height"]) && typeof value.width === "number" && Number.isSafeInteger(value.width) && value.width >= WINDOW_SIZE_INPUT.minimum && typeof value.height === "number" && Number.isSafeInteger(value.height) && value.height >= WINDOW_SIZE_INPUT.minimum;
}

function isWindowGeometry(value: unknown): value is WindowGeometry {
  return exactRecord(value, ["position", "size", "displayId"]) && (value.position === null || isWindowPosition(value.position)) && (value.size === null || isWindowSize(value.size)) && (value.displayId === null || (typeof value.displayId === "number" && Number.isSafeInteger(value.displayId)));
}

export const WINDOW_GEOMETRY: SettingCodec<WindowGeometry> = Object.freeze({
  key: SETTING_KEYS.windowGeometry,
  defaultValue: { position: null, size: null, displayId: null },
  validate: isWindowGeometry,
  restore: (value) => {
    const restored = exactRecord(value, ["position"]) ? { ...value, size: null, displayId: null } : exactRecord(value, ["position", "size"]) ? { ...value, displayId: null } : value;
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

export function sameDisplays(left: readonly DisplayOption[], right: readonly DisplayOption[]): boolean {
  return left.length === right.length && left.every((display, index) => {
    const other = right[index]!;
    return display.id === other.id && display.label === other.label && display.scaleFactor === other.scaleFactor && display.workArea.x === other.workArea.x && display.workArea.y === other.workArea.y && display.workArea.width === other.workArea.width && display.workArea.height === other.workArea.height;
  });
}
