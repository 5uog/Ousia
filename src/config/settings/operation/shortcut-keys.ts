/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const SHORTCUT_MODIFIER_FIELDS = { Control: "ctrlKey", Alt: "altKey", Shift: "shiftKey", Super: "metaKey" } as const;
export const SHORTCUT_MODIFIERS = Object.keys(SHORTCUT_MODIFIER_FIELDS) as (keyof typeof SHORTCUT_MODIFIER_FIELDS)[];
export const SHORTCUT_SEPARATOR = "+";

export const FUNCTION_KEY = /^F(?:[1-9]|1[0-9]|2[0-4])$/u;
export const CHARACTER_KEY = /^[A-Z0-9]$/u;
export const SYMBOL_KEYS = [")", "!", "@", "#", "$", "%", "^", "&", "*", "(", ":", ";", "=", "<", ",", "_", "-", ">", ".", "?", "/", "~", "`", "{", "]", "[", "|", "\\", "}", "\""] as const;
export const NAMED_KEYS = {
  " ": "Space",
  Tab: "Tab",
  Enter: "Return",
  Escape: "Escape",

  Backspace: "Backspace",
  Delete: "Delete",
  Insert: "Insert",

  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
  Home: "Home",
  End: "End",
  PageUp: "PageUp",
  PageDown: "PageDown",

  PrintScreen: "PrintScreen",
  "+": "Plus"
} as const;

export const MODIFIER_ALIASES = { control: "Control", ctrl: "Control", alt: "Alt", option: "Alt", shift: "Shift", super: "Super", meta: "Super", command: "Super", cmd: "Super" } as const;

export const ALT_GRAPH_MODIFIER = "AltGraph";
export const PAGE_FIND_SHORTCUT = `Control${SHORTCUT_SEPARATOR}F`;
export const FOCUS_AND_ACTIVATION_SHORTCUTS = Object.freeze([NAMED_KEYS.Tab, `Shift${SHORTCUT_SEPARATOR}${NAMED_KEYS.Tab}`, NAMED_KEYS.Enter, NAMED_KEYS[" "], NAMED_KEYS.Escape, PAGE_FIND_SHORTCUT]);
