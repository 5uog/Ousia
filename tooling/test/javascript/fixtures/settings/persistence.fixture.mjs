/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { root, load } from "./runtime.fixture.mjs";

const { openDatabase } = load(join(root, "src/storage/database/connection.js"));
const { createSettings } = load(join(root, "src/storage/settings/values.js"));

const MEMORY_DATABASE = ":memory:";
const READ_ONLY_FIXTURE_SQL = "PRAGMA query_only = ON";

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
  settingsSqlite: { joinSecond: "settings.sqlite3", value: false, writeVersionedThird: true, writeVersionedThirdDisabled: false, writeVersioned: "invalid" },

  settingsApplicationState: {
    connect: "alwaysOnTop",
    applicationFailure: () => ({ id: /** @type {const} */ ("error.request.failed") }),
    applicationFailureSecond: "apply failure",
    errorTextSecond: "fixture",
    errorTextThird: "read failure",
    key: "alwaysOnTop",
    update: true,
    expectedApplication: () => ({ stored: true, timing: "immediate", status: "applied", effective: true }),
    updateDisabled: false,
    expectedApplicationStoredTimingStatus: () => ({
      stored: false,
      timing: "immediate",
      status: "failed",
      effective: true,
      error: { id: "error.request.failed" }
    }),
    at: -1,
    expectedDetail: () => /apply failure/,
    expectedDetail2: () => /read failure/,
    keyBackground: "background",
    value: true,
    expectedApplication2: () => ({ stored: true, timing: "next-startup", status: "pending", effective: null })
  },

  settingsDesktopStorage: {
    joinSecond: "desktop-preferences.sqlite3",
    expectedLength: /** @type {const} */ (20),
    expectedSize: /** @type {const} */ (20),
    isRequest: "desktopSetting",
    get: "confirmationStyle",
    expectedGet: /** @type {const} */ ("application"),
    connect: "confirmationStyle",
    key: "confirmationStyle",
    value: "invalid",
    valueSystem: "system",
    expectedEffective: /** @type {const} */ ("system"),
    connectAlwaysOnTop: "alwaysOnTop",
    keyAlwaysOnTop: "alwaysOnTop",
    valueEnabled: true,
    expectedStatus: /** @type {const} */ ("applied"),
    applicationFailure: () => ({ id: /** @type {const} */ ("error.desktop.apply") }),
    valueDisabled: false,
    expectedStatusFailed: /** @type {const} */ ("failed"),
    expectedGetSystem: /** @type {const} */ ("system"),
    getTray: "tray",
    keyBackground: "background",
    recordEffective: "background",
    recordEffectiveSecond: false,
    expectedApplication: () => ({ stored: true, timing: "next-startup", status: "pending", effective: false })
  }
};
