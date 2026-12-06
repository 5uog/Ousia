/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord, isRecord } from "../shared/validation";
import type { ParameterlessMessageId } from "../shared/messages/types";

const DEFAULT_SIDEBAR_WIDTH = 292;
export const SIDEBAR_WIDTH = Object.freeze({ initial: DEFAULT_SIDEBAR_WIDTH, choices: [240, DEFAULT_SIDEBAR_WIDTH, 360] as const, minimum: 1, step: 1 });
export const SIDEBAR_LOCATION = { category: "interface", section: "sidebar" } as const;

export const SIDEBAR_PLACEMENTS = ["left", "right"] as const;
export type SidebarPlacement = (typeof SIDEBAR_PLACEMENTS)[number];

export function isSidebarPlacement(value: unknown): value is SidebarPlacement {
  return SIDEBAR_PLACEMENTS.some((placement) => placement === value);
}

export const SIDEBAR_MODES = ["labels", "icons"] as const;
export type SidebarMode = (typeof SIDEBAR_MODES)[number];

export function isSidebarMode(value: unknown): value is SidebarMode {
  return SIDEBAR_MODES.some((mode) => mode === value);
}

export interface SidebarValues {
  autoCollapse: boolean;
  mode: SidebarMode;
  width: number;
  placement: SidebarPlacement;
}

export const SIDEBAR_FIELDS = ["width", "placement", "mode", "autoCollapse"] as const satisfies readonly (keyof SidebarValues)[];
export type SidebarField = (typeof SIDEBAR_FIELDS)[number];
export const DEFAULT_SIDEBAR: Readonly<SidebarValues> = Object.freeze({ width: SIDEBAR_WIDTH.initial, autoCollapse: false, mode: "labels", placement: "left" });
export const SIDEBAR_LABELS = { width: "ui.sidebar.width", placement: "ui.sidebar.placement", mode: "ui.sidebar.mode", autoCollapse: "ui.sidebar.autoCollapse" } as const satisfies Record<SidebarField, ParameterlessMessageId>;

export function isSidebarWidth(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= SIDEBAR_WIDTH.minimum;
}

export function isSidebarValues(value: unknown): value is SidebarValues {
  return exactRecord(value, SIDEBAR_FIELDS) && isSidebarWidth(value.width) && typeof value.autoCollapse === "boolean" && isSidebarMode(value.mode) && isSidebarPlacement(value.placement);
}

export function restoreSidebar(value: unknown): SidebarValues | null {
  if (!isRecord(value)) return null;

  const restored = { ...DEFAULT_SIDEBAR, ...value };
  return isSidebarValues(restored) ? restored : null;
}

export function sameSidebarField(left: SidebarValues, right: SidebarValues, field: SidebarField): boolean {
  return left[field] === right[field];
}

export function sameSidebar(left: SidebarValues, right: SidebarValues): boolean {
  return SIDEBAR_FIELDS.every((field) => sameSidebarField(left, right, field));
}

export type SidebarObservation = Readonly<{
  [K in SidebarField]: K extends "width" ? number | false | null : K extends "mode" ? boolean | null : boolean
}>;

export function isSidebarObservation(value: unknown): value is SidebarObservation {
  return exactRecord(value, SIDEBAR_FIELDS) && SIDEBAR_FIELDS.every((field) => {
    if (field === "width") return value[field] === null || value[field] === false || isSidebarWidth(value[field]);
    if (field === "mode") return value[field] === null || typeof value[field] === "boolean";
    return typeof value[field] === "boolean";
  });
}
