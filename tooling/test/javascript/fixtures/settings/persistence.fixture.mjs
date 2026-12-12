/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { readFileSync } from "node:fs";
import { root, load } from "./runtime.fixture.mjs";

const { openDatabase } = load(join(root, "src/storage/database/connection.js"));
const { createSettings } = load(join(root, "src/storage/settings/values.js"));

const MEMORY_DATABASE = ":memory:";
const READ_ONLY_FIXTURE_SQL = readFileSync(new URL("./sql/read-only.sql", import.meta.url), "utf8");

const fixtureKey = "test-setting";
const fixtureSchema = 1;

/** @param {unknown} value @returns {value is boolean} */
const validate = (value) => typeof value === "boolean";

/** @param {unknown} value @returns {import("../../../../../src/config/settings/definition.js").RestoredValue<boolean>} */
const restore = (value) => typeof value === "boolean" ? { ok: true, value } : { ok: false };

/** @type {import("../../../../../src/config/settings/definition.js").SettingDefinition<boolean>} */
const definition = {
  key: fixtureKey,
  defaultValue: false,
  validate,
  restore,
  version: fixtureSchema,
  location: { category: "window", section: "display" },
  timing: "immediate",
  earlyStartup: false,
  importable: true,
  resettable: true,
  migrate: (_version, value) => restore(value)
};

const { openStorage } = load(join(root, "src/storage/entry.js"));

export { openDatabase, createSettings, MEMORY_DATABASE, READ_ONLY_FIXTURE_SQL, fixtureSchema, definition, openStorage };

export const persistenceCases = {
  settingsSqlite: { databaseName: "settings.sqlite3", initialValue: false, updatedValue: true, rejectedValue: false, invalidValue: "invalid" },

  settingsApplicationState: {
    topmostKey: "alwaysOnTop",
    applyFailureMessage: () => ({ id: /** @type {const} */ ("error.request.failed") }),
    applyFailureDetail: "apply failure",
    failedReadSubject: "fixture",
    failedReadDetail: "read failure",
    enabledValue: true,
    appliedState: () => ({ stored: true, timing: "immediate", status: "applied", effective: true }),
    disabledValue: false,
    failedState: () => ({
      stored: false,
      timing: "immediate",
      status: "failed",
      effective: true,
      error: { id: "error.request.failed" }
    }),
    lastFailureIndex: -1,
    applyFailurePattern: () => /apply failure/,
    readFailurePattern: () => /read failure/,
    backgroundKey: "background",
    backgroundEnabledValue: true,
    pendingBackgroundState: () => ({ stored: true, timing: "next-startup", status: "pending", effective: null })
  },

  settingsDesktopStorage: {
    databaseName: "desktop-preferences.sqlite3",
    expectedSettingCount: /** @type {const} */ (20),
    expectedUniqueKeyCount: /** @type {const} */ (20),
    requestId: "desktopSetting",
    confirmationStyleKey: "confirmationStyle",
    initialConfirmationStyle: /** @type {const} */ ("application"),
    invalidValue: "invalid",
    systemConfirmationStyle: "system",
    expectedConfirmationStyle: /** @type {const} */ ("system"),
    topmostKey: "alwaysOnTop",
    enabledValue: true,
    appliedStatus: /** @type {const} */ ("applied"),
    applyFailureMessage: () => ({ id: /** @type {const} */ ("error.desktop.apply") }),
    disabledValue: false,
    failedStatus: /** @type {const} */ ("failed"),
    persistedConfirmationStyle: /** @type {const} */ ("system"),
    trayKey: "tray",
    backgroundKey: "background",
    backgroundEffectiveValue: false,
    pendingBackgroundState: () => ({ stored: true, timing: "next-startup", status: "pending", effective: false })
  }
};
