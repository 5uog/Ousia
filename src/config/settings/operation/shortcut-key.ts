/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DESKTOP_PLATFORMS } from "../../../constants/desktop-platform";
import { MACOS_QUIT_ACCELERATOR } from "../../app/desktop/platform";
import { ALT_GRAPH_MODIFIER, CHARACTER_KEY, FUNCTION_KEY, MODIFIER_ALIASES, NAMED_KEYS, SHORTCUT_MODIFIER_FIELDS, SHORTCUT_MODIFIERS, SHORTCUT_SEPARATOR, SYMBOL_KEYS } from "../../../constants/shortcut-keys";
import { FOCUS_AND_ACTIVATION_SHORTCUTS } from "./shortcut-keys";

export type ShortcutKeyEvent = Readonly<{
  key: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
  isComposing: boolean;
  getModifierState: (key: string) => boolean
}>;

function canonicalKey(value: string): string | null {
  const upper = value.toUpperCase();
  if (FUNCTION_KEY.test(upper) || CHARACTER_KEY.test(upper)) return upper;

  const lower = value.toLowerCase();
  const entry = Object.entries(NAMED_KEYS).find(([key, name]) => key.toLowerCase() === lower || name.toLowerCase() === lower);
  return entry?.[1] ?? SYMBOL_KEYS.find((key) => key.toLowerCase() === lower) ?? null;
}

export function canonicalShortcut(value: string): string | null {
  const trimmed = value.trim();
  const normalized = trimmed === SHORTCUT_SEPARATOR ? NAMED_KEYS[SHORTCUT_SEPARATOR] : trimmed.endsWith(SHORTCUT_SEPARATOR + SHORTCUT_SEPARATOR) ? `${trimmed.slice(0, -SHORTCUT_SEPARATOR.length)}${NAMED_KEYS[SHORTCUT_SEPARATOR]}` : trimmed;
  const parts = normalized.split(SHORTCUT_SEPARATOR).map((part) => part.trim());
  const rawKey = parts.pop();
  const key = rawKey === undefined ? null : canonicalKey(rawKey);
  if (!key) return null;

  const modifiers = parts.map((part) => Object.entries(MODIFIER_ALIASES).find(([alias]) => alias === part.toLowerCase())?.[1]);
  if (modifiers.some((modifier) => modifier === undefined) || new Set(modifiers).size !== modifiers.length) return null;

  return [...SHORTCUT_MODIFIERS.filter((modifier) => modifiers.includes(modifier)), key].join(SHORTCUT_SEPARATOR);
}

export function isShortcut(value: unknown): value is string {
  return typeof value === "string" && canonicalShortcut(value) === value;
}

export function shortcutFromEvent(event: ShortcutKeyEvent): string | null {
  if (event.isComposing || event.getModifierState(ALT_GRAPH_MODIFIER)) return null;

  const key = canonicalKey(event.key);
  if (!key) return null;

  const modifiers = SHORTCUT_MODIFIERS.filter((modifier) => event[SHORTCUT_MODIFIER_FIELDS[modifier]]);
  return canonicalShortcut([...modifiers, key].join(SHORTCUT_SEPARATOR));
}

export function reservedShortcuts(platform: string): readonly string[] {
  const quit = canonicalShortcut(MACOS_QUIT_ACCELERATOR);

  return platform === DESKTOP_PLATFORMS.mac && quit !== null ? [...FOCUS_AND_ACTIVATION_SHORTCUTS, quit] : FOCUS_AND_ACTIVATION_SHORTCUTS;
}
