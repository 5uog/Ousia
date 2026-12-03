/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SPLASH_DURATION } from "./appearance";
import type { Appearance, SplashPreferences } from "./appearance";

export const DEFAULT_SPLASH_PREFERENCES: Readonly<SplashPreferences> = Object.freeze({ showSplash: true, splashMinimumSeconds: SPLASH_DURATION.initial });
export const DEFAULT_APPEARANCE: Appearance = { language: "en", theme: "dark", showTaskbar: false, ...DEFAULT_SPLASH_PREFERENCES };
