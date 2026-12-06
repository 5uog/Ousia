/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { isNavigationState } from "../../ui/navigation/navigation-pages";
import type { NavigationState } from "../../ui/navigation/navigation-pages";
import { SETTING_KEYS } from "../../storage/paths";
import type { SettingCodec } from "../definition";

export const NAVIGATION_STATE_STORAGE: SettingCodec<NavigationState | null> = Object.freeze({
  key: SETTING_KEYS.navigationState,
  defaultValue: null,
  validate: (value): value is NavigationState | null => value === null || isNavigationState(value),
  restore: (value) => ({ ok: true, value: isNavigationState(value) ? value : null })
});
