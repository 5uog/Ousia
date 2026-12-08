/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { join } from "node:path";
import { root, load } from "./runtime.fixture.mjs";
import { LANGUAGES } from "./appearance.fixture.mjs";

const { ApplicationFailure, diagnosticOf } = /** @type {typeof import("../../../../../src/config/shared/messages/failure.js")} */ (load(join(root, "src/config/shared/messages/failure.js")));

const { failureDiagnostic, translate } = load(join(root, "src/config/shared/messages/catalog.js"));

const diagnosticCatalogs = Object.fromEntries(LANGUAGES.map((language) => [language, load(join(root, `src/config/shared/messages/data/diagnostic-${language}.json`))]));

const uiCatalogs = Object.fromEntries(LANGUAGES.map((language) => [language, load(join(root, `src/config/ui/data/ui-${language}.json`))]));

const forbiddenLogSyntax = /[{}"「」『』“”：:]|\b(?:true|false|revision|next-startup|defaultSize|alwaysOnTop)\b|版/u;

function assertNaturalLog(message) {
  for (const language of LANGUAGES) {
    const text = translate(language, message);
    assert.notEqual(text, uiCatalogs[language]["ui.unknown"]);
    assert.doesNotMatch(text, forbiddenLogSyntax);
  }
}

function assertFixedLog(message, expectedId) {
  assert.equal(message.id, expectedId);
  assert.equal(message.params, undefined);
  for (const language of LANGUAGES) assert.equal(translate(language, message), diagnosticCatalogs[language][expectedId]);

  assertNaturalLog(message);
}

const { createEventStream } = load(join(root, "src/event-stream/stream.js"));

const { DIAGNOSTIC_LIMIT } = load(join(root, "src/config/event-stream/logging.js"));

const { desktopLogSubject, desktopLogValue, desktopValueMessage } = load(join(root, "src/config/settings/desktop/desktop-label.js"));

const errorId = (id) => (error) => error instanceof ApplicationFailure && error.error.id === id;

function fixtureException() {
  try {
    JSON.parse("{");
  } catch (error) {
    return error;
  }
}

export { translate, errorId, ApplicationFailure, assertFixedLog, diagnosticCatalogs, uiCatalogs, forbiddenLogSyntax, assertNaturalLog, createEventStream, DIAGNOSTIC_LIMIT, desktopLogSubject, desktopLogValue, desktopValueMessage, diagnosticOf, failureDiagnostic, fixtureException };
