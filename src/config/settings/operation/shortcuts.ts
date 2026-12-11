/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SETTING_KEYS } from "../../storage/paths";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import { INITIAL_SETTING_REVISION } from "../definition";
import type { SettingDefinition, StoredSetting } from "../definition";
import { PAGE_FIND_SHORTCUT } from "./shortcut-keys";
import { isShortcut } from "./shortcut-key";
import { SHORTCUT_ACTION_IDS } from "./shortcut-actions";
import type { ShortcutAction } from "./shortcut-actions";

export type Shortcuts = Readonly<Record<ShortcutAction, string | null>>;
export const DEFAULT_SHORTCUTS: Shortcuts = Object.freeze(Object.fromEntries(SHORTCUT_ACTION_IDS.map((action) => [action, null])) as Record<ShortcutAction, null>);
export const SHORTCUTS_TARGET = "keyboard-shortcuts";
export const shortcutTarget = (action: ShortcutAction) => `${SHORTCUTS_TARGET}-${action}`;
export type ShortcutChange = Readonly<{
  action: ShortcutAction;
  expectedRevision: number;
  value: string | null
}>;
export type ShortcutSnapshot = Readonly<{
  record: StoredSetting<Shortcuts>;
  effectiveRevision: number | null;
  reserved: readonly string[]
}>;

export function isShortcuts(value: unknown): value is Shortcuts {
  if (!exactRecord(value, SHORTCUT_ACTION_IDS)) return false;

  const assigned = SHORTCUT_ACTION_IDS.map((action) => value[action]).filter((key) => key !== null);
  return assigned.every(isShortcut) && new Set(assigned).size === assigned.length;
}

export function hasShortcutConflict(assignments: Shortcuts, value: string, reserved: readonly string[], except?: ShortcutAction): boolean {
  return reserved.includes(value) || SHORTCUT_ACTION_IDS.some((action) => action !== except && assignments[action] === value);
}

export function isShortcutChange(value: unknown): value is ShortcutChange {
  return exactRecord(value, ["action", "expectedRevision", "value"]) && SHORTCUT_ACTION_IDS.some((action) => action === value.action) && isNonnegativeInteger(value.expectedRevision) && (value.value === null || isShortcut(value.value));
}

function restoreShortcuts(value: unknown) {
  if (!isShortcuts(value)) return { ok: false as const };

  const restored = { ...value };
  for (const action of SHORTCUT_ACTION_IDS) {
    if (restored[action] === PAGE_FIND_SHORTCUT) restored[action] = null;
  }

  return { ok: true as const, value: restored };
}

export const SHORTCUTS: SettingDefinition<Shortcuts> = Object.freeze<SettingDefinition<Shortcuts>>({
  key: SETTING_KEYS.shortcuts,
  defaultValue: DEFAULT_SHORTCUTS,
  version: 2,
  location: { category: "operation", section: "shortcuts" },
  timing: "immediate",
  earlyStartup: false,
  importable: true,
  resettable: true,
  validate: isShortcuts,
  restore: restoreShortcuts,
  migrate: (version, value) => version === 1 ? restoreShortcuts(value) : { ok: false }
});

export const INITIAL_SHORTCUT_SNAPSHOT: ShortcutSnapshot = Object.freeze({
  record: { version: SHORTCUTS.version, revision: INITIAL_SETTING_REVISION, value: DEFAULT_SHORTCUTS },
  effectiveRevision: null,
  reserved: []
});
