/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PAGES } from "../../ui/navigation/navigation-pages";
import type { Page } from "../../ui/navigation/navigation-pages";

const pageLabels = Object.fromEntries(PAGES.map(({ id, label }) => [id, label])) as Record<Page, (typeof PAGES)[number]["label"]>;
export const SHORTCUT_COMMANDS = { focusSearch: "search", submitCalculation: "calculate" } as const;
export const SHORTCUT_ACTIONS = Object.freeze({ ...pageLabels, [SHORTCUT_COMMANDS.focusSearch]: "ui.shortcuts.search", [SHORTCUT_COMMANDS.submitCalculation]: "ui.shortcuts.calculate" } as const);
export type ShortcutAction = keyof typeof SHORTCUT_ACTIONS;
export const SHORTCUT_ACTION_IDS = Object.freeze(Object.keys(SHORTCUT_ACTIONS) as ShortcutAction[]);
