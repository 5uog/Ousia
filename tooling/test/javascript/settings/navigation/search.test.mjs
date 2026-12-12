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
import { searchCases as testData } from "../../fixtures/settings/navigation/search.fixture.mjs";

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
const { isRequest } = load(join(root, "src/config/ipc/validation.js"));
const { CONTRACT_VERSION } = load(join(root, "src/config/ipc/channels.js"));
const { LANGUAGES } = load(join(root, "src/config/settings/appearance/appearance.js"));
const { formatTimestamp } = load(join(root, "src/ui/client/regional/datetime.js"));

function candidate(target, term, scope = "pages") {
  return {
    page: testData.setup.page,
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
  const samples = testData.searchScope;
  const database = openDatabase(join(root, samples.joinSecond));

  try {
    const service = createSearchSettings(createSettings(database));
    assert.deepEqual(service.snapshot().value.scopes, samples.expectedScopes());

    assert.equal(isSearchChange(request(service, samples.requestSecond())), false);
    assert.equal(isSearchChange(request(service, samples.requestSecondScopes())), false);
    assert.equal(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: request(service, samples.requestSecond2()) }), true);

    const logs = service.change(request(service, samples.requestSecond3()));

    assert.deepEqual(logs.map(({ id }) => id), samples.expectedMap());
    for (const language of LANGUAGES) {
      for (const log of logs) assert.notEqual(translate(language, log), translate(language, samples.translateSecond()));
      for (const key of SEARCH_FIELD_IDS) {
        assert.ok(SEARCH_TARGETS.some(({ target, category, label }) => target === SEARCH_FIELDS[key].target && category === "operation" && label === SEARCH_FIELDS[key].label));
      }
    }

    const id = samples.id;
    assert.equal(jobSearchId(jobSearchTarget(id)), id);
    assert.equal(jobSearchId(jobSearchTarget(samples.jobSearchTarget)), null);

    const timestamp = new Date(samples.date).toISOString();
    const jobs = [
      {
        id,
        manifest: { createdAt: timestamp, input: samples.input() }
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

    const candidates = searchCandidates(jobs, samples.searchCandidatesSecond, (message) => translate(samples.translate, message));
    assert.ok(matchingPageCandidates(candidates, samples.matchingPageCandidatesSecond, translate(samples.translate, samples.translateSecondId())).some(({ target }) => target === jobSearchTarget(id)));
    assert.ok(matchingPageCandidates(candidates, samples.matchingPageCandidatesSecondSettings, samples.matchingPageCandidatesThird).every(({ page }) => page === "settings"));
    assert.deepEqual(matchingPageCandidates(candidates, samples.matchingPageCandidatesSecondSettings, samples.matchingPageCandidatesThirdEmpty), samples.expectedMatchingPageCandidates());

    const matches = matchingCandidates(candidates, translate(samples.translate, samples.translateSecondId()), service.snapshot().value);
    assert.deepEqual(matches.map(({ target }) => target), [jobSearchTarget(id)]);

    service.change(request(service, samples.requestSecond2()));
    assert.deepEqual(matchingCandidates(candidates, samples.matchingCandidatesSecond, service.snapshot().value), samples.expectedMatchingCandidates());
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.search.history"), () => {
  const samples = testData.searchHistory;
  const path = join(root, samples.joinSecond);
  let database = openDatabase(path);

  try {
    let service = createSearchSettings(createSettings(database));
    const initial = service.snapshot();

    assert.equal(service.history(historyRequest(service, samples.historyRequestSecond)), false);
    assert.deepEqual(service.snapshot().value.history, samples.expectedHistory());

    service.change(request(service, samples.requestSecond()));
    const first = historyRequest(service, samples.historyRequestSecondFirst);
    const second = historyRequest(service, samples.historyRequestSecondSecond);

    assert.equal(service.history(first), true);
    assert.equal(service.history(second), true);
    assert.equal(service.history(first), true);
    assert.deepEqual(service.snapshot().value.history, samples.expectedHistory2());
    assert.deepEqual(service.observe(initial.preferencesRevision), samples.expectedObserve());
    assert.deepEqual(service.observe(service.snapshot().preferencesRevision), samples.expectedObserveChangedApplied());
    assert.deepEqual(service.observe(service.snapshot().preferencesRevision), samples.expectedObserve());
    assert.equal(service.clearObservation(), true);
    assert.deepEqual(service.observe(service.snapshot().preferencesRevision), samples.expectedObserve2());
    database.close();

    database = openDatabase(path);
    service = createSearchSettings(createSettings(database));
    assert.deepEqual(service.snapshot().value.history, samples.expectedHistory2());
    assert.deepEqual(service.observe(service.snapshot().preferencesRevision), samples.expectedObserve2());
    const late = historyRequest(service, samples.historyRequestSecondLate);
    assert.equal(service.history(historyRequest(service, samples.historyRequestSecondNull)), true);
    assert.equal(service.history(late), false);
    assert.deepEqual(service.snapshot().value.history, samples.expectedHistory());

    assert.equal(service.history(historyRequest(service, samples.historyRequestSecondAnother)), true);
    const previous = historyRequest(service, samples.historyRequestSecondPrevious);
    service.change(request(service, samples.requestSecondSaveHistory()));
    service.change(request(service, samples.requestSecond()));
    assert.equal(service.history(previous), false);
    assert.deepEqual(service.snapshot().value.history, samples.expectedHistory());
    assert.equal(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: historyRequest(service, samples.historyRequestSecondSample) }), false);
    assert.equal(SEARCH_PREFERENCES.validate({ ...service.snapshot().value, saveHistory: samples.saveHistory, history: samples.history() }), false);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.search.limit"), () => {
  const samples = testData.searchLimit;
  const database = openDatabase(join(root, samples.joinSecond));

  try {
    const service = createSearchSettings(createSettings(database));
    assert.equal(service.snapshot().value.limit, null);

    for (const limit of [samples.testSecond, samples.testSecond2, samples.testSecondValue15, Infinity, Number.MAX_SAFE_INTEGER + 1, samples.testSecondValue2]) assert.equal(isSearchChange(request(service, { limit })), false);

    const all = Array.from(samples.from(), (_, index) => index);
    assert.equal(displayedSuggestions(all, samples.displayedSuggestionsSecond), all);
    assert.deepEqual(displayedSuggestions(all, samples.displayedSuggestionsSecondValue1), samples.expectedDisplayedSuggestions());
    assert.equal(displayedSuggestions(all, samples.displayedSuggestionsSecondValue7).length, samples.expectedLength);
    assert.deepEqual(displayedSuggestions(all, Number.MAX_SAFE_INTEGER), all);
    assert.equal(all.length, samples.expectedLengthValue40);

    assert.deepEqual(service.change(request(service, samples.requestSecond())), samples.expectedChange());
    assert.equal(createSearchSettings(createSettings(database)).snapshot().value.limit, samples.expectedLimit);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.search.matching"), () => {
  const samples = testData.searchMatching;
  const defaults = searchPreferences(SEARCH_PREFERENCES.defaultValue);
  const candidates = [candidate(samples.candidate, samples.candidateSecond), candidate(samples.candidateExact, samples.candidateSecondSettings), candidate(samples.candidateSame, samples.candidateSecondSETTINGS), candidate(samples.candidateJapanese, samples.candidateSecond2), candidate(samples.candidateExcluded, samples.candidateSecondSettings, samples.candidateThird)];
  const targets = (query, mode) => matchingCandidates(candidates, query, { ...defaults, mode }).map(({ target }) => target);

  assert.deepEqual(targets(samples.targets, samples.targetsSecond), samples.expectedTargets());
  assert.deepEqual(targets(samples.targetsSetting, samples.targetsSecondPartial), samples.expectedTargets2());
  assert.deepEqual(targets(samples.targetsSettings, samples.targetsSecondFuzzy), samples.expectedTargets3());
  assert.deepEqual(targets(samples.targetsSetitngs, samples.targetsSecondFuzzy), samples.expectedTargets2());
  assert.deepEqual(targets(samples.targets2, samples.targetsSecondPartial), samples.expectedTargets4());
  assert.deepEqual(targets(samples.targets3, samples.targetsSecond), samples.expectedTargets4());
  assert.deepEqual(targets(samples.targets4, samples.targetsSecondFuzzy), samples.expectedTargets4());
  assert.deepEqual(targets(samples.targetsZz, samples.targetsSecondFuzzy), samples.expectedTargets5());
  assert.deepEqual(targets(samples.targets5, samples.targetsSecondFuzzy), samples.expectedTargets5());
  assert.equal(normalizeSearch(samples.normalizeSearch), samples.expectedNormalizeSearch);
  assert.equal(isSearchChange({
    expectedRevision: samples.expectedRevision,
    value: { ...defaults, mode: "unknown" }
  }), false);
});
