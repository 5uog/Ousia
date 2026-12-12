/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const searchCases = {
  setup: {
    compileSources: () => ["config", "constants", "storage", "app/startup/settings", "ui/client/navigation", "ui/client/regional"],
    page: "jobs"
  },

  searchScope: {
    joinSecond: "search-scope.sqlite3",
    expectedScopes: () => ["pages", "settings"],
    requestSecond: () => ({
      scopes: ["history", "history"]
    }),
    requestSecondScopes: () => ({
      scopes: ["unknown"]
    }),
    isRequest: "searchChange",
    requestSecond2: () => ({
      scopes: []
    }),
    requestSecond3: () => ({
      scopes: ["history"]
    }),
    expectedMap: () => ["log.search.scope.pages.disabled", "log.search.scope.settings.disabled", "log.search.scope.history.enabled"],
    translateSecond: () => ({ id: "ui.unknown" }),
    id: /** @type {const} */ ("12345678-1234-1234-1234-123456789abc"),
    jobSearchTarget: "invalid",
    date: "2026-12-31T23:59:58",
    input: () => ({ kind: "projection" }),
    expectedDates: () => ({ en: "12/31/2026, 11:59:58 PM", ja: "2026/12/31 23:59:58" }),
    searchCandidatesSecond: "en",
    translate: "en",
    matchingPageCandidatesSecond: "jobs",
    translateSecondId: () => ({ id: "ui.jobs.history" }),
    matchingPageCandidatesSecondSettings: "settings",
    matchingPageCandidatesThird: "theme",
    matchingPageCandidatesThirdEmpty: "",
    expectedMatchingPageCandidates: () => [],
    matchingCandidatesSecond: "history",
    expectedMatchingCandidates: () => []
  },

  searchHistory: {
    joinSecond: "search-history.sqlite3",
    historyRequestSecond: "private",
    expectedHistory: () => [],
    requestSecond: () => ({ saveHistory: true }),
    historyRequestSecondFirst: "first",
    historyRequestSecondSecond: "second",
    expectedHistory2: () => ["first", "second"],
    expectedObserve: () => ({ changed: false, applied: false }),
    expectedObserveChangedApplied: () => ({ changed: true, applied: true }),
    expectedObserve2: () => ({ changed: true, applied: false }),
    historyRequestSecondLate: "late",
    historyRequestSecondNull: null,
    historyRequestSecondAnother: "another",
    historyRequestSecondPrevious: "previous",
    requestSecondSaveHistory: () => ({ saveHistory: false }),
    isRequest: "searchHistory",
    historyRequestSecondSample: " ",
    saveHistory: false,
    history: () => ["private"]
  },

  searchLimit: {
    joinSecond: "search-limit.sqlite3",
    testSecond: 0,
    testSecond2: -1,
    testSecondValue15: 1.5,
    testSecondValue2: "2",
    from: () => ({ length: 40 }),
    displayedSuggestionsSecond: null,
    displayedSuggestionsSecondValue1: 1,
    expectedDisplayedSuggestions: () => [0],
    displayedSuggestionsSecondValue7: 7,
    expectedLength: /** @type {const} */ (7),
    expectedLengthValue40: /** @type {const} */ (40),
    requestSecond: () => ({ limit: 7 }),
    expectedChange: () => [
      {
        id: "log.search.limit.saved",
        params: { count: 7 }
      }
    ],
    expectedLimit: /** @type {const} */ (7)
  },

  searchMatching: {
    candidate: "partial",
    candidateSecond: "Open settings",
    candidateExact: "exact",
    candidateSecondSettings: "Settings",
    candidateSame: "same",
    candidateSecondSETTINGS: "SETTINGS",
    candidateJapanese: "japanese",
    candidateSecond2: "カタカナ検索",
    candidateExcluded: "excluded",
    candidateThird: "history",
    targets: "ＳＥＴＴＩＮＧＳ",
    targetsSecond: "exact",
    expectedTargets: () => ["exact", "same"],
    targetsSetting: "setting",
    targetsSecondPartial: "partial",
    expectedTargets2: () => ["partial", "exact", "same"],
    targetsSettings: "settings",
    targetsSecondFuzzy: "fuzzy",
    expectedTargets3: () => ["exact", "same", "partial"],
    targetsSetitngs: "setitngs",
    targets2: "かたかな",
    expectedTargets4: () => ["japanese"],
    targets3: "ｶﾀｶﾅ検索",
    targets4: "かたがな",
    targetsZz: "zz",
    expectedTargets5: () => [],
    targets5: "　",
    normalizeSearch: " ＡＢＣ ",
    expectedNormalizeSearch: /** @type {const} */ ("abc"),
    expectedRevision: 0
  }
};
