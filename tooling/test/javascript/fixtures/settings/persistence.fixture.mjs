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
