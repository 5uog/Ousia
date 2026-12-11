/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import { createRequire } from "node:module";
import messages from "../../../../messages/src/catalog.cjs";
import { compileSources } from "../../fixtures/compile.fixture.mjs";

const root = compileSources(["config", "storage", "app/startup/settings", "ui/client/navigation", "ui/client/regional"]);
const load = createRequire(import.meta.url);
const { SEARCH_PREFERENCES, SEARCH_FIELDS, SEARCH_FIELD_IDS, searchPreferences, isSearchChange } = load(join(root, "src/config/settings/operation/search.js"));
const { createSearchSettings } = load(join(root, "src/app/startup/settings/search.js"));
const { createSettings } = load(join(root, "src/storage/settings/values.js"));
const { openDatabase } = load(join(root, "src/storage/database/connection.js"));
const { translate } = load(join(root, "src/config/shared/messages/catalog.js"));
const { SEARCH_TARGETS } = load(join(root, "src/config/ui/navigation/navigation.js"));
const { jobSearchId, jobSearchTarget } = load(join(root, "src/config/ui/navigation/search-history.js"));
const { searchCandidates } = load(join(root, "src/ui/client/navigation/search/candidates.js"));
const { displayedSuggestions } = load(join(root, "src/ui/client/navigation/search/limit.js"));
const { matchingCandidates, matchingPageCandidates, normalizeSearch } = load(join(root, "src/ui/client/navigation/search/matching.js"));
const { isRequest } = load(join(root, "src/config/ipc/validation.js"));
const { CONTRACT_VERSION } = load(join(root, "src/config/ipc/channels.js"));
const { LANGUAGES } = load(join(root, "src/config/settings/appearance/appearance.js"));
const { formatTimestamp } = load(join(root, "src/ui/client/regional/datetime.js"));

function candidate(target, term, scope = "pages") {
  return {
    page: "jobs",
    scope,
    target,
    label: term,
    terms: [term]
  };
}

function historyRequest(service, query) {
  return { expectedRevision: service.snapshot().historyEpoch, query };
}

function request(service, change) {
  const snapshot = service.snapshot();
  return {
    expectedRevision: snapshot.preferencesRevision,
    value: { ...searchPreferences(snapshot.value), ...change }
  };
}

test(messages.logText("test.settings.search.scope"), () => {
  const database = openDatabase(join(root, "search-scope.sqlite3"));

  try {
    const service = createSearchSettings(createSettings(database));
    assert.deepEqual(service.snapshot().value.scopes, ["pages", "settings"]);

    assert.equal(isSearchChange(request(service, {
      scopes: ["history", "history"]
    })), false);
    assert.equal(isSearchChange(request(service, {
      scopes: ["unknown"]
    })), false);
    assert.equal(isRequest("searchChange", { version: CONTRACT_VERSION, input: request(service, {
      scopes: []
    }) }), true);

    const logs = service.change(request(service, {
      scopes: ["history"]
    }));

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

    const timestamp = new Date("2026-12-31T23:59:58").toISOString();
    const jobs = [
      {
        id,
        manifest: {
          createdAt: timestamp,
          input: { kind: "projection" }
        }
      }
    ];
    const expectedDates = { en: "12/31/2026, 11:59:58 PM", ja: "2026/12/31 23:59:58" };

    for (const language of LANGUAGES) {
      const expected = expectedDates[language];
      const history = searchCandidates(jobs, language, (message) => translate(language, message)).find(({ scope }) => scope === "history");

      assert.equal(formatTimestamp(timestamp, language), expected);
      assert.ok(history);
      assert.ok(history.label.includes(expected));
      assert.ok(history.terms.includes(expected));
      assert.ok(history.terms.includes(timestamp));
    }

    const candidates = searchCandidates(jobs, "en", (message) => translate("en", message));
    assert.ok(matchingPageCandidates(candidates, "jobs", translate("en", { id: "ui.jobs.history" })).some(({ target }) => target === jobSearchTarget(id)));
    assert.ok(matchingPageCandidates(candidates, "settings", "theme").every(({ page }) => page === "settings"));
    assert.deepEqual(matchingPageCandidates(candidates, "settings", ""), []);

    const matches = matchingCandidates(candidates, translate("en", { id: "ui.jobs.history" }), service.snapshot().value);
    assert.deepEqual(matches.map(({ target }) => target), [jobSearchTarget(id)]);

    service.change(request(service, {
      scopes: []
    }));
    assert.deepEqual(matchingCandidates(candidates, "history", service.snapshot().value), []);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.search.history"), () => {
  const path = join(root, "search-history.sqlite3");
  let database = openDatabase(path);

  try {
    let service = createSearchSettings(createSettings(database));
    const initial = service.snapshot();

    assert.equal(service.history(historyRequest(service, "private")), false);
    assert.deepEqual(service.snapshot().value.history, []);

    service.change(request(service, { saveHistory: true }));
    const first = historyRequest(service, "first");
    const second = historyRequest(service, "second");

    assert.equal(service.history(first), true);
    assert.equal(service.history(second), true);
    assert.equal(service.history(first), true);
    assert.deepEqual(service.snapshot().value.history, ["first", "second"]);
    assert.deepEqual(service.observe(initial.preferencesRevision), { changed: false, applied: false });
    assert.deepEqual(service.observe(service.snapshot().preferencesRevision), { changed: true, applied: true });
    assert.deepEqual(service.observe(service.snapshot().preferencesRevision), { changed: false, applied: false });
    assert.equal(service.clearObservation(), true);
    assert.deepEqual(service.observe(service.snapshot().preferencesRevision), { changed: true, applied: false });
    database.close();

    database = openDatabase(path);
    service = createSearchSettings(createSettings(database));
    assert.deepEqual(service.snapshot().value.history, ["first", "second"]);
    assert.deepEqual(service.observe(service.snapshot().preferencesRevision), { changed: true, applied: false });
    const late = historyRequest(service, "late");
    assert.equal(service.history(historyRequest(service, null)), true);
    assert.equal(service.history(late), false);
    assert.deepEqual(service.snapshot().value.history, []);

    assert.equal(service.history(historyRequest(service, "another")), true);
    const previous = historyRequest(service, "previous");
    service.change(request(service, { saveHistory: false }));
    service.change(request(service, { saveHistory: true }));
    assert.equal(service.history(previous), false);
    assert.deepEqual(service.snapshot().value.history, []);
    assert.equal(isRequest("searchHistory", { version: CONTRACT_VERSION, input: historyRequest(service, " ") }), false);
    assert.equal(SEARCH_PREFERENCES.validate({
      ...service.snapshot().value,
      saveHistory: false,
      history: ["private"]
    }), false);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.search.limit"), () => {
  const database = openDatabase(join(root, "search-limit.sqlite3"));

  try {
    const service = createSearchSettings(createSettings(database));
    assert.equal(service.snapshot().value.limit, null);

    for (const limit of [0, -1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1, "2"]) assert.equal(isSearchChange(request(service, { limit })), false);

    const all = Array.from({ length: 40 }, (_, index) => index);
    assert.equal(displayedSuggestions(all, null), all);
    assert.deepEqual(displayedSuggestions(all, 1), [0]);
    assert.equal(displayedSuggestions(all, 7).length, 7);
    assert.deepEqual(displayedSuggestions(all, Number.MAX_SAFE_INTEGER), all);
    assert.equal(all.length, 40);

    assert.deepEqual(service.change(request(service, { limit: 7 })), [
      {
        id: "log.search.limit.saved",
        params: { count: 7 }
      }
    ]);
    assert.equal(createSearchSettings(createSettings(database)).snapshot().value.limit, 7);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.search.matching"), () => {
  const defaults = searchPreferences(SEARCH_PREFERENCES.defaultValue);
  const candidates = [candidate("partial", "Open settings"), candidate("exact", "Settings"), candidate("same", "SETTINGS"), candidate("japanese", "カタカナ検索"), candidate("excluded", "Settings", "history")];
  const targets = (query, mode) => matchingCandidates(candidates, query, { ...defaults, mode }).map(({ target }) => target);

  assert.deepEqual(targets("ＳＥＴＴＩＮＧＳ", "exact"), ["exact", "same"]);
  assert.deepEqual(targets("setting", "partial"), ["partial", "exact", "same"]);
  assert.deepEqual(targets("settings", "fuzzy"), ["exact", "same", "partial"]);
  assert.deepEqual(targets("setitngs", "fuzzy"), ["partial", "exact", "same"]);
  assert.deepEqual(targets("かたかな", "partial"), ["japanese"]);
  assert.deepEqual(targets("ｶﾀｶﾅ検索", "exact"), ["japanese"]);
  assert.deepEqual(targets("かたがな", "fuzzy"), ["japanese"]);
  assert.deepEqual(targets("zz", "fuzzy"), []);
  assert.deepEqual(targets("　", "fuzzy"), []);
  assert.equal(normalizeSearch(" ＡＢＣ "), "abc");
  assert.equal(isSearchChange({
    expectedRevision: 0,
    value: { ...defaults, mode: "unknown" }
  }), false);
});
