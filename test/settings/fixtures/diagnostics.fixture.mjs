/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { root, load } from "./runtime.fixture.mjs";
import { LANGUAGES } from "./appearance.fixture.mjs";

const { ApplicationFailure, diagnosticOf } = /** @type {typeof import("../../../src/config/shared/messages/failure.js")} */ (load(join(root, "src/config/shared/messages/failure.js")));
const { failureDiagnostic, translate } = load(join(root, "src/config/shared/messages/catalog.js"));

const diagnosticCatalogs = Object.fromEntries(LANGUAGES.map((language) => [language, load(join(root, `src/config/shared/messages/data/diagnostic-${language}.json`))]));
const uiCatalogs = Object.fromEntries(LANGUAGES.map((language) => [language, load(join(root, `src/config/ui/data/ui-${language}.json`))]));

const forbiddenLogSyntax = /[{}"「」『』“”：:]|\b(?:true|false|revision|next-startup|defaultSize|alwaysOnTop)\b|版/u;

const { createEventStream } = load(join(root, "src/event-stream/stream.js"));
const { DIAGNOSTIC_LIMIT } = load(join(root, "src/config/event-stream/logging.js"));

const { desktopLogSubject, desktopLogValue, desktopValueMessage } = load(join(root, "src/config/settings/desktop/desktop-label.js"));

const errorId = (id) => (error) => error instanceof ApplicationFailure && error.error.id === id;

function fixtureException() {
  try {
    JSON.parse(readFileSync(new URL("../../electron/fixtures/data/truncated-object.json.invalid", import.meta.url), "utf8").trimEnd());
  } catch (error) {
    return error;
  }
}

export { translate, errorId, ApplicationFailure, diagnosticCatalogs, uiCatalogs, forbiddenLogSyntax, createEventStream, DIAGNOSTIC_LIMIT, desktopLogSubject, desktopLogValue, desktopValueMessage, diagnosticOf, failureDiagnostic, fixtureException };
