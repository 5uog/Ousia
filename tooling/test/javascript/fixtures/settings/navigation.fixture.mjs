/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { root, load } from "./runtime.fixture.mjs";

const { SETTINGS_CATEGORIES, DEFAULT_SETTINGS_CATEGORY } = load(join(root, "src/config/ui/navigation/settings-categories.js"));

const { SEARCH_TARGETS, isNavigationIntent } = load(join(root, "src/config/ui/navigation/navigation.js"));

const { settingsMenuPlacement, settingsMenuEndPadding } = load(join(root, "src/config/ui/overlays/settings-menu.js"));

const { projectStyleProperty, projectPixelLength, projectAttribute } = load(join(root, "src/ui/client/layout/dom-projection.js"));

const { POPUP_LAYOUT } = load(join(root, "src/config/ui/overlays/popup.js"));

const expectedCategories = ["general", "window", "interface", "theme", "application-icon", "splash", "operation", "regional", "notifications", "privacy", "performance", "storage", "backup", "logs", "updates", "debug"];

const invalidCategory = "unknown-category";

export { SETTINGS_CATEGORIES, DEFAULT_SETTINGS_CATEGORY, SEARCH_TARGETS, isNavigationIntent, settingsMenuPlacement, settingsMenuEndPadding, projectStyleProperty, projectPixelLength, projectAttribute, POPUP_LAYOUT, expectedCategories, invalidCategory };
