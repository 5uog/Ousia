/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import { createRequire } from "node:module";
import messages from "../../messages/src/catalog.cjs";
import { compiledSettingsSources } from "./fixtures/settings.fixture.mjs";

const root = compiledSettingsSources(["config", "storage", "app/startup/settings", "ui/client/navigation"]);
const load = createRequire(import.meta.url);
const { SEARCH_FIELDS, SEARCH_FIELD_IDS, searchPreferences, isSearchChange } = load(join(root, "src/config/settings/operation/search.js"));
const { createSearchSettings } = load(join(root, "src/app/startup/settings/search.js"));
const { createSettings } = load(join(root, "src/storage/settings/values.js"));
const { openDatabase } = load(join(root, "src/storage/database/connection.js"));
const { translate } = load(join(root, "src/config/shared/messages/catalog.js"));
const { SEARCH_TARGETS } = load(join(root, "src/config/ui/navigation/navigation.js"));
const { jobSearchId, jobSearchTarget } = load(join(root, "src/config/ui/navigation/search-history.js"));
const { searchCandidates } = load(join(root, "src/ui/client/navigation/search-candidates.js"));
const { matchingCandidates } = load(join(root, "src/ui/client/navigation/search-matching.js"));
const { isRequest } = load(join(root, "src/config/ipc/validation.js"));
const { CONTRACT_VERSION } = load(join(root, "src/config/ipc/channels.js"));
const { LANGUAGES } = load(join(root, "src/config/settings/appearance/appearance.js"));

function request(service, change) {
  const snapshot = service.snapshot();
  return { expectedRevision: snapshot.preferencesRevision, value: { ...searchPreferences(snapshot.value), ...change } };
}

test(messages.logText("test.settings.search.scope"), () => {
  const database = openDatabase(join(root, "search-scope.sqlite3"));
  try {
    const service = createSearchSettings(createSettings(database));
    assert.deepEqual(service.snapshot().value.scopes, ["pages", "settings"]);
    assert.equal(isSearchChange(request(service, { scopes: ["history", "history"] })), false);
    assert.equal(isSearchChange(request(service, { scopes: ["unknown"] })), false);
    assert.equal(isRequest("searchChange", { version: CONTRACT_VERSION, input: request(service, { scopes: [] }) }), true);
    const logs = service.change(request(service, { scopes: ["history"] }));
    assert.deepEqual(logs.map(({ id }) => id), ["log.search.scope.pages.disabled", "log.search.scope.settings.disabled", "log.search.scope.history.enabled"]);
    for (const language of LANGUAGES) {
      for (const log of logs) assert.notEqual(translate(language, log), translate(language, { id: "ui.unknown" }));
      for (const key of SEARCH_FIELD_IDS) {
        assert.ok(SEARCH_TARGETS.some(({ target, category, label }) => target === SEARCH_FIELDS[key].target && category === "operation" && label === SEARCH_FIELDS[key].label));
      }
    }
    const id = "12345678-1234-1234-1234-123456789abc";
    assert.equal(jobSearchId(jobSearchTarget(id)), id);
    assert.equal(jobSearchId(jobSearchTarget("invalid")), null);
    const jobs = [{ id, manifest: { createdAt: "2026-12-08T09:00:00.000Z", input: { kind: "projection" } } }];
    const candidates = searchCandidates(jobs, "en", (message) => translate("en", message));
    const matches = matchingCandidates(candidates, translate("en", { id: "ui.jobs.history" }), service.snapshot().value);
    assert.deepEqual(matches.map(({ target }) => target), [jobSearchTarget(id)]);
    service.change(request(service, { scopes: [] }));
    assert.deepEqual(matchingCandidates(candidates, "history", service.snapshot().value), []);
  } finally {
    database.close();
  }
});
