/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { LANGUAGES } from "../fixtures/settings/appearance.fixture.mjs";
import { translate, diagnosticCatalogs, uiCatalogs, forbiddenLogSyntax } from "../fixtures/settings/diagnostics.fixture.mjs";

export function assertNaturalLog(message) {
  for (const language of LANGUAGES) {
    const text = translate(language, message);
    assert.notEqual(text, uiCatalogs[language]["ui.unknown"]);
    assert.doesNotMatch(text, forbiddenLogSyntax);
  }
}

export function assertFixedLog(message, expectedId) {
  assert.equal(message.id, expectedId);
  assert.equal(message.params, undefined);
  for (const language of LANGUAGES) assert.equal(translate(language, message), diagnosticCatalogs[language][expectedId]);

  assertNaturalLog(message);
}
