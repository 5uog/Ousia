/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import { createRequire } from "node:module";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { compileSources } from "../../helpers/compile.mjs";
import { searchCases as testData, searchCandidate } from "../../fixtures/settings/navigation/search.fixture.mjs";

const root = compileSources(testData.setup.compileSources());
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
const { isRequest } = load(join(root, "src/config/ipc/schemas/validation.js"));
const { CONTRACT_VERSION } = load(join(root, "src/constants/ipc.js"));
const { LANGUAGES } = load(join(root, "src/config/settings/appearance/appearance.js"));
const { formatTimestamp } = load(join(root, "src/ui/client/regional/datetime.js"));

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
  const samples = testData.searchScope;
  const database = openDatabase(join(root, samples.databaseFilename));

  try {
    const service = createSearchSettings(createSettings(database));
    assert.deepEqual(service.snapshot().value.scopes, samples.defaultScopes());

    assert.equal(isSearchChange(request(service, samples.duplicateScopeChange())), false);
    assert.equal(isSearchChange(request(service, samples.unknownScopeChange())), false);
    assert.equal(isSearchChange(request(service, samples.sparseScopeChange())), false);
    assert.equal(isRequest(samples.changeOperation, { version: CONTRACT_VERSION, input: request(service, samples.emptyScopeChange()) }), true);

    const logs = service.change(request(service, samples.historyOnlyChange()));

    assert.deepEqual(logs.map(({ id }) => id), samples.historyOnlyLogIds());
    for (const language of LANGUAGES) {
      for (const log of logs) assert.notEqual(translate(language, log), translate(language, samples.unknownMessage()));
      for (const key of SEARCH_FIELD_IDS) {
        assert.ok(SEARCH_TARGETS.some(({ target, category, label }) => target === SEARCH_FIELDS[key].target && category === "operation" && label === SEARCH_FIELDS[key].label));
      }
    }

    const id = samples.historyJobId;
    assert.equal(jobSearchId(jobSearchTarget(id)), id);
    assert.equal(jobSearchId(jobSearchTarget(samples.invalidJobId)), null);

    const timestamp = new Date(samples.historyTimestamp).toISOString();
    const jobs = [
      {
        id,
        manifest: { createdAt: timestamp, input: samples.projectionJobInput() }
      }
    ];
    const expectedDates = samples.expectedDates();

    for (const language of LANGUAGES) {
      const expected = expectedDates[language];
      const history = searchCandidates(jobs, language, (message) => translate(language, message)).find(({ scope }) => scope === "history");

      assert.equal(formatTimestamp(timestamp, language), expected);
      assert.ok(history);
      assert.ok(history.label.includes(expected));
      assert.ok(history.terms.includes(expected));
      assert.ok(history.terms.includes(timestamp));
    }

    const candidates = searchCandidates(jobs, samples.candidateLanguage, (message) => translate(samples.translationLanguage, message));
    assert.ok(matchingPageCandidates(candidates, samples.jobPage, translate(samples.translationLanguage, samples.jobHistoryMessage())).some(({ target }) => target === jobSearchTarget(id)));
    assert.ok(matchingPageCandidates(candidates, samples.settingsPage, samples.themeQuery).every(({ page }) => page === "settings"));
    assert.deepEqual(matchingPageCandidates(candidates, samples.settingsPage, samples.emptyQuery), samples.emptyPageMatches());

    const matches = matchingCandidates(candidates, translate(samples.translationLanguage, samples.jobHistoryMessage()), service.snapshot().value);
    assert.deepEqual(matches.map(({ target }) => target), [jobSearchTarget(id)]);

    service.change(request(service, samples.emptyScopeChange()));
    assert.deepEqual(matchingCandidates(candidates, samples.historyQuery, service.snapshot().value), samples.disabledScopeMatches());
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.search.history"), () => {
  const samples = testData.searchHistory;
  assert.equal(SEARCH_PREFERENCES.validate({ ...SEARCH_PREFERENCES.defaultValue, ...samples.enableHistoryChange(), history: samples.sparseHistory() }), false);
  const path = join(root, samples.databaseFilename);
  let database = openDatabase(path);

  try {
    let service = createSearchSettings(createSettings(database));
    const initial = service.snapshot();

    assert.equal(service.history(historyRequest(service, samples.privateQuery)), false);
    assert.deepEqual(service.snapshot().value.history, samples.emptyHistory());

    service.change(request(service, samples.enableHistoryChange()));
    const first = historyRequest(service, samples.firstQuery);
    const second = historyRequest(service, samples.secondQuery);

    assert.equal(service.history(first), true);
    assert.equal(service.history(second), true);
    assert.equal(service.history(first), true);
    assert.deepEqual(service.snapshot().value.history, samples.retainedHistory());
    assert.deepEqual(service.observe(initial.preferencesRevision), samples.unchangedObservation());
    assert.deepEqual(service.observe(service.snapshot().preferencesRevision), samples.appliedObservation());
    assert.deepEqual(service.observe(service.snapshot().preferencesRevision), samples.unchangedObservation());
    assert.equal(service.clearObservation(), true);
    assert.deepEqual(service.observe(service.snapshot().preferencesRevision), samples.clearedObservation());
    database.close();

    database = openDatabase(path);
    service = createSearchSettings(createSettings(database));
    assert.deepEqual(service.snapshot().value.history, samples.retainedHistory());
    assert.deepEqual(service.observe(service.snapshot().preferencesRevision), samples.clearedObservation());
    const late = historyRequest(service, samples.lateQuery);
    assert.equal(service.history(historyRequest(service, samples.clearQuery)), true);
    assert.equal(service.history(late), false);
    assert.deepEqual(service.snapshot().value.history, samples.emptyHistory());

    assert.equal(service.history(historyRequest(service, samples.additionalQuery)), true);
    const previous = historyRequest(service, samples.previousEpochQuery);
    service.change(request(service, samples.disableHistoryChange()));
    service.change(request(service, samples.enableHistoryChange()));
    assert.equal(service.history(previous), false);
    assert.deepEqual(service.snapshot().value.history, samples.emptyHistory());
    assert.equal(isRequest(samples.historyOperation, { version: CONTRACT_VERSION, input: historyRequest(service, samples.blankQuery) }), false);
    assert.equal(SEARCH_PREFERENCES.validate({ ...service.snapshot().value, saveHistory: samples.disabledHistory, history: samples.forbiddenPrivateHistory() }), false);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.search.limit"), () => {
  const samples = testData.searchLimit;
  const database = openDatabase(join(root, samples.databaseFilename));

  try {
    const service = createSearchSettings(createSettings(database));
    assert.equal(service.snapshot().value.limit, null);

    for (const limit of [samples.zeroLimit, samples.negativeLimit, samples.fractionalLimit, samples.infiniteLimit, samples.unsafeIntegerLimit, samples.stringLimit]) assert.equal(isSearchChange(request(service, { limit })), false);

    const all = Array.from(samples.completeSuggestionRange(), (_, index) => index);
    assert.equal(displayedSuggestions(all, samples.unlimitedSuggestionLimit), all);
    assert.deepEqual(displayedSuggestions(all, samples.singleSuggestionLimit), samples.firstSuggestionOnly());
    assert.equal(displayedSuggestions(all, samples.restrictedSuggestionLimit).length, samples.restrictedSuggestionCount);
    assert.deepEqual(displayedSuggestions(all, samples.maximumSafeLimit), all);
    assert.equal(all.length, samples.completeSuggestionCount);

    assert.deepEqual(service.change(request(service, samples.restrictedLimitChange())), samples.expectedLimitLog());
    assert.equal(createSearchSettings(createSettings(database)).snapshot().value.limit, samples.persistedLimit);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.search.matching"), () => {
  const samples = testData.searchMatching;
  const defaults = searchPreferences(SEARCH_PREFERENCES.defaultValue);
  const candidates = [searchCandidate(samples.partialTarget, samples.partialLabel), searchCandidate(samples.exactTarget, samples.exactLabel), searchCandidate(samples.equivalentTarget, samples.uppercaseLabel), searchCandidate(samples.japaneseTarget, samples.japaneseLabel), searchCandidate(samples.excludedHistoryTarget, samples.exactLabel, samples.excludedHistoryScope)];
  const targets = (query, mode) => matchingCandidates(candidates, query, { ...defaults, mode }).map(({ target }) => target);

  assert.deepEqual(targets(samples.fullwidthQuery, samples.exactMode), samples.exactMatches());
  assert.deepEqual(targets(samples.partialQuery, samples.partialMode), samples.partialMatches());
  assert.deepEqual(targets(samples.exactWordQuery, samples.fuzzyMode), samples.fuzzyRankedMatches());
  assert.deepEqual(targets(samples.transposedQuery, samples.fuzzyMode), samples.partialMatches());
  assert.deepEqual(targets(samples.hiraganaPrefixQuery, samples.partialMode), samples.japaneseMatches());
  assert.deepEqual(targets(samples.halfwidthKatakanaQuery, samples.exactMode), samples.japaneseMatches());
  assert.deepEqual(targets(samples.misspelledHiraganaQuery, samples.fuzzyMode), samples.japaneseMatches());
  assert.deepEqual(targets(samples.unmatchedQuery, samples.fuzzyMode), samples.noMatches());
  assert.deepEqual(targets(samples.fullwidthSpaceQuery, samples.fuzzyMode), samples.noMatches());
  assert.equal(normalizeSearch(samples.normalizationInput), samples.normalizedQuery);
  assert.equal(isSearchChange({
    expectedRevision: samples.invalidModeRevision,
    value: { ...defaults, mode: samples.unknownMode }
  }), false);
});
