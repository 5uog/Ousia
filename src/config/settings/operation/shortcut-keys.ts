/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { NAMED_KEYS, SHORTCUT_SEPARATOR } from "../../../constants/shortcut-keys";

export const PAGE_FIND_SHORTCUT = `Control${SHORTCUT_SEPARATOR}F`;
export const FOCUS_AND_ACTIVATION_SHORTCUTS = Object.freeze([NAMED_KEYS.Tab, `Shift${SHORTCUT_SEPARATOR}${NAMED_KEYS.Tab}`, NAMED_KEYS.Enter, NAMED_KEYS[" "], NAMED_KEYS.Escape, PAGE_FIND_SHORTCUT]);
