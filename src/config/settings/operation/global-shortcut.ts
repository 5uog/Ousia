/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SETTING_KEYS } from "../../storage/paths";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import { INITIAL_SETTING_REVISION } from "../definition";
import type { SettingApplication, SettingDefinition, StoredSetting } from "../definition";
import { PAGE_FIND_SHORTCUT } from "./shortcut-keys";
import { isShortcut } from "./shortcut-key";

export const GLOBAL_SHORTCUT_TARGET = "global-shortcut";
export type GlobalShortcutChange = Readonly<{
  expectedRevision: number;
  value: string | null
}>;
export type GlobalShortcutSnapshot = Readonly<{
  record: StoredSetting<string | null>;
  application: SettingApplication<string | null>
}>;

export function hasGlobalShortcutConflict(snapshot: GlobalShortcutSnapshot, value: string): boolean {
  return snapshot.record.value === value || snapshot.application.effective === value;
}

function isGlobalShortcut(value: unknown): value is string | null {
  return value === null || isShortcut(value);
}

export function isGlobalShortcutChange(value: unknown): value is GlobalShortcutChange {
  return exactRecord(value, ["expectedRevision", "value"]) && isNonnegativeInteger(value.expectedRevision) && isGlobalShortcut(value.value);
}

function restoreGlobalShortcut(value: unknown) {
  if (!isGlobalShortcut(value)) return { ok: false as const };

  return { ok: true as const, value: value === PAGE_FIND_SHORTCUT ? null : value };
}

export const GLOBAL_SHORTCUT: SettingDefinition<string | null> = Object.freeze<SettingDefinition<string | null>>({
  key: SETTING_KEYS.globalShortcut,
  defaultValue: null,
  version: 2,
  location: { category: "operation", section: "shortcuts" },
  timing: "immediate",
  earlyStartup: false,
  importable: true,
  resettable: true,
  validate: isGlobalShortcut,
  restore: restoreGlobalShortcut,
  migrate: (version, value) => version === 1 ? restoreGlobalShortcut(value) : { ok: false }
});

export const INITIAL_GLOBAL_SHORTCUT_SNAPSHOT: GlobalShortcutSnapshot = Object.freeze<GlobalShortcutSnapshot>({
  record: { version: GLOBAL_SHORTCUT.version, revision: INITIAL_SETTING_REVISION, value: GLOBAL_SHORTCUT.defaultValue },
  application: { stored: GLOBAL_SHORTCUT.defaultValue, timing: GLOBAL_SHORTCUT.timing, status: "pending", effective: null }
});
