/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import { UUID_PATTERN } from "../../../constants/identity";
import { THEME_MODES } from "./theme-base";
import type { ThemeMode } from "./theme-base";
import { isCustomTheme, sameCustomTheme } from "./custom-theme";
import { isThemeSchedule, sameThemeSchedule } from "./theme-schedule";
import { isThemeVisuals, sameThemeVisuals } from "./theme-visuals";
import { isThemeBackground, isBackgroundMode } from "./theme-background";

import type { ThemeSchedule } from "./theme-schedule";
import type { CustomTheme } from "./custom-theme";
import type { ThemeVisuals } from "./theme-visuals";
import type { ThemeBackground, BackgroundMode } from "./theme-background";

export type ThemeDefinition = {
  theme: ThemeMode;
  themeSchedule: ThemeSchedule;
  customTheme: CustomTheme;
  visuals: ThemeVisuals;
  backgroundImage: ThemeBackground;
  backgroundMode: BackgroundMode
};
export const THEME_DEFINITION_FIELDS = ["theme", "themeSchedule", "customTheme", "visuals", "backgroundImage", "backgroundMode"] as const satisfies readonly (keyof ThemeDefinition)[];
export type ThemePreset = Readonly<{
  id: string;
  name: string;
  definition: ThemeDefinition
}>;
export type ThemePresetLibrary = Readonly<{
  selected: string | null;
  entries: readonly ThemePreset[]
}>;
export const EMPTY_THEME_PRESETS: ThemePresetLibrary = Object.freeze({ selected: null, entries: Object.freeze([]) });

export type ThemePresetAction = (
  {
    action: "save";
    name: string
  } | {
    action: "duplicate" | "rename";
    id: string;
    name: string
  } | {
    action: "apply" | "delete";
    id: string
  }
);
export type ThemePresetCommand = Readonly<{
  expectedRevision: number
}> & ThemePresetAction;

export function isPresetName(value: unknown): value is string {
  return typeof value === "string" && value.trim() === value && value.length > 0 && !/[\p{Cc}\p{Cf}]/u.test(value);
}

function isId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function isThemeDefinition(value: unknown): value is ThemeDefinition {
  return exactRecord(value, THEME_DEFINITION_FIELDS) && THEME_MODES.some((mode) => mode === value.theme) && isThemeSchedule(value.themeSchedule) && isCustomTheme(value.customTheme) && isThemeVisuals(value.visuals) && isThemeBackground(value.backgroundImage) && isBackgroundMode(value.backgroundMode);
}

export function themeDefinition(appearance: ThemeDefinition): ThemeDefinition {
  const { theme, themeSchedule, customTheme, visuals, backgroundImage, backgroundMode } = appearance;
  return { theme, themeSchedule, customTheme, visuals, backgroundImage, backgroundMode };
}

export function sameThemeDefinition(left: ThemeDefinition, right: ThemeDefinition): boolean {
  return left.theme === right.theme && sameThemeSchedule(left.themeSchedule, right.themeSchedule) && sameCustomTheme(left.customTheme, right.customTheme) && sameThemeVisuals(left.visuals, right.visuals) && left.backgroundImage === right.backgroundImage && left.backgroundMode === right.backgroundMode;
}

function isThemePreset(value: unknown): value is ThemePreset {
  return exactRecord(value, ["id", "name", "definition"]) && isId(value.id) && isPresetName(value.name) && isThemeDefinition(value.definition);
}

export function isThemePresetLibrary(value: unknown): value is ThemePresetLibrary {
  if (!exactRecord(value, ["selected", "entries"]) || !Array.isArray(value.entries)) return false;
  const entries = Array.from(value.entries);
  if (!entries.every(isThemePreset)) return false;

  const ids = new Set(entries.map(({ id }) => id));
  return ids.size === value.entries.length && (value.selected === null || (isId(value.selected) && ids.has(value.selected)));
}

export function sameThemePresetLibrary(left: ThemePresetLibrary, right: ThemePresetLibrary): boolean {
  return left.selected === right.selected && left.entries.length === right.entries.length && left.entries.every((entry, index) => {
    const other = right.entries[index];
    return other !== undefined && entry.id === other.id && entry.name === other.name && sameThemeDefinition(entry.definition, other.definition);
  });
}

export function isThemePresetCommand(value: unknown): value is ThemePresetCommand {
  if (exactRecord(value, ["expectedRevision", "action", "name"])) return isNonnegativeInteger(value.expectedRevision) && value.action === "save" && isPresetName(value.name);
  if (exactRecord(value, ["expectedRevision", "action", "id", "name"])) return isNonnegativeInteger(value.expectedRevision) && (value.action === "duplicate" || value.action === "rename") && isId(value.id) && isPresetName(value.name);
  return exactRecord(value, ["expectedRevision", "action", "id"]) && isNonnegativeInteger(value.expectedRevision) && (value.action === "apply" || value.action === "delete") && isId(value.id);
}
