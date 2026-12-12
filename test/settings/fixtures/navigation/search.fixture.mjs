/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const searchCases = {
  setup: {
    compileSources: () => ["config", "constants", "helpers", "storage", "app/startup/settings", "ui/client/navigation", "ui/client/regional"],
    page: "jobs",
    defaultCandidateScope: "pages"
  },

  searchScope: {
    databaseFilename: "search-scope.sqlite3",
    defaultScopes: () => ["pages", "settings"],
    duplicateScopeChange: () => ({
      scopes: ["history", "history"]
    }),
    sparseScopeChange: () => ({ scopes: new Array(1) }),
    unknownScopeChange: () => ({
      scopes: ["unknown"]
    }),
    changeOperation: "searchChange",
    emptyScopeChange: () => ({
      scopes: []
    }),
    historyOnlyChange: () => ({
      scopes: ["history"]
    }),
    historyOnlyLogIds: () => ["log.search.scope.pages.disabled", "log.search.scope.settings.disabled", "log.search.scope.history.enabled"],
    unknownMessage: () => ({ id: "ui.unknown" }),
    historyJobId: /** @type {const} */ ("12345678-1234-1234-1234-123456789abc"),
    invalidJobId: "invalid",
    historyTimestamp: "2026-12-31T23:59:58",
    projectionJobInput: () => ({ kind: "projection" }),
    expectedDates: () => ({ en: "12/31/2026, 11:59:58 PM", ja: "2026/12/31 23:59:58" }),
    candidateLanguage: "en",
    translationLanguage: "en",
    jobPage: "jobs",
    jobHistoryMessage: () => ({ id: "ui.jobs.history" }),
    settingsPage: "settings",
    themeQuery: "theme",
    emptyQuery: "",
    emptyPageMatches: () => [],
    historyQuery: "history",
    disabledScopeMatches: () => []
  },

  searchHistory: {
    databaseFilename: "search-history.sqlite3",
    privateQuery: "private",
    emptyHistory: () => [],
    sparseHistory: () => new Array(1),
    enableHistoryChange: () => ({ saveHistory: true }),
    firstQuery: "first",
    secondQuery: "second",
    retainedHistory: () => ["first", "second"],
    unchangedObservation: () => ({ changed: false, applied: false }),
    appliedObservation: () => ({ changed: true, applied: true }),
    clearedObservation: () => ({ changed: true, applied: false }),
    lateQuery: "late",
    clearQuery: null,
    additionalQuery: "another",
    previousEpochQuery: "previous",
    disableHistoryChange: () => ({ saveHistory: false }),
    historyOperation: "searchHistory",
    blankQuery: " ",
    disabledHistory: false,
    forbiddenPrivateHistory: () => ["private"]
  },

  searchLimit: {
    databaseFilename: "search-limit.sqlite3",
    zeroLimit: 0,
    negativeLimit: -1,
    fractionalLimit: 1.5,
    stringLimit: "2",
    infiniteLimit: Infinity,
    unsafeIntegerLimit: Number.MAX_SAFE_INTEGER + 1,
    maximumSafeLimit: Number.MAX_SAFE_INTEGER,
    completeSuggestionRange: () => ({ length: 40 }),
    unlimitedSuggestionLimit: null,
    singleSuggestionLimit: 1,
    firstSuggestionOnly: () => [0],
    restrictedSuggestionLimit: 7,
    restrictedSuggestionCount: /** @type {const} */ (7),
    completeSuggestionCount: /** @type {const} */ (40),
    restrictedLimitChange: () => ({ limit: 7 }),
    expectedLimitLog: () => [
      {
        id: "log.search.limit.saved",
        params: { count: 7 }
      }
    ],
    persistedLimit: /** @type {const} */ (7)
  },

  searchMatching: {
    partialTarget: "partial",
    partialLabel: "Open settings",
    exactTarget: "exact",
    exactLabel: "Settings",
    equivalentTarget: "same",
    uppercaseLabel: "SETTINGS",
    japaneseTarget: "japanese",
    japaneseLabel: "カタカナ検索",
    excludedHistoryTarget: "excluded",
    excludedHistoryScope: "history",
    fullwidthQuery: "ＳＥＴＴＩＮＧＳ",
    exactMode: "exact",
    exactMatches: () => ["exact", "same"],
    partialQuery: "setting",
    partialMode: "partial",
    partialMatches: () => ["partial", "exact", "same"],
    exactWordQuery: "settings",
    fuzzyMode: "fuzzy",
    fuzzyRankedMatches: () => ["exact", "same", "partial"],
    transposedQuery: "setitngs",
    hiraganaPrefixQuery: "かたかな",
    japaneseMatches: () => ["japanese"],
    halfwidthKatakanaQuery: "ｶﾀｶﾅ検索",
    misspelledHiraganaQuery: "かたがな",
    unmatchedQuery: "zz",
    noMatches: () => [],
    fullwidthSpaceQuery: "　",
    normalizationInput: " ＡＢＣ ",
    normalizedQuery: /** @type {const} */ ("abc"),
    invalidModeRevision: 0,
    unknownMode: "unknown"
  }
};

/** @param {string} target @param {string} term @param {string} [scope] */
export function searchCandidate(target, term, scope = searchCases.setup.defaultCandidateScope) {
  return {
    page: searchCases.setup.page,
    scope,
    target,
    label: term,
    terms: [term]
  };
}
