/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

export const FIXTURE_CONTEXT_ENV = "OUSIA_TEST_FIXTURE_CONTEXT";
export const FIXTURE_CONTEXT_FILE = "fixture-context.json";

export function fixtureContext() {
  const path = process.env[FIXTURE_CONTEXT_ENV];
  assert.ok(path);
  return JSON.parse(readFileSync(path, "utf8"));
}
