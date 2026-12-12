/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const hierarchyCases = {
  settingsHierarchy: {
    page: "settings",
    observed: true,
    isRequest: "navigate",
    translateSecond: () => ({ id: "ui.unknown" }),
    pageJobs: "jobs",
    observedDisabled: false,
    target: "unknown",
    hasOwnSecond: "settingsMenu",
    isRequestReportRendererOperation: "reportRendererOperation",
    inputCases: () => [
      null,
      "arbitrary",
      { id: "log.started" },
      { level: "error" }
    ],
    input: () => ({ x: 0, y: 0 }),
    expectedSearch: () => ["jobs", "general", "theme", "window", "splash", "splash", "splash", "application-icon", "storage", "general", "logs"],
    slice: 0
  },

  settingsMenuPlacement: {
    viewport: () => ({ width: 800, height: 600 }),
    menu: () => ({ width: 200, height: 400 }),
    anchor: () => ({ left: 260, right: 280, top: 100, bottom: 138 }),
    left: 80,
    low: () => ({ left: 20, right: 40, top: 530, bottom: 568 }),
    short: () => ({ width: 800, height: 300 }),
    top: 600,
    bottom: 638
  },

  settingsMenuInsets: {
    settingsMenuEndPadding: 1,
    settingsMenuEndPaddingSecond: 1,
    settingsMenuEndPaddingThird: 5,
    settingsMenuEndPaddingFourth: 7,

    settingsMenuEndPaddingValue2: 2,
    settingsMenuEndPaddingSecondValue2: 2,
    settingsMenuEndPaddingThirdValue12: 12,
    settingsMenuEndPaddingFourthValue8: 8,
    expectedSettingsMenuEndPadding: /** @type {const} */ (4),

    settingsMenuEndPaddingFourthValue5: 5,

    settingsMenuEndPaddingFourthValue5001: 5.001,

    settingsMenuEndPaddingSecondValue0: 0,
    settingsMenuEndPaddingFourthValue4: 4
  },

  settingsStyleProjection: {
    push: null,

    returnedValue: "",

    property: /** @type {const} */ ("--test-length"),

    projectPixelLengthThird: 20,

    projectPixelLengthThirdValue215: 21.5,

    projectStylePropertyThird: "21.5px",

    projectStylePropertyThirdNull: null,

    expectedWrites: "20px",
    expectedWritesValue215px: "21.5px",
    expectedWritesNull: null,

    attribute: /** @type {const} */ ("data-density"),

    projectAttributeThird: "compact",

    projectAttributeThirdNull: null,

    expectedMutations: "compact",
    expectedMutationsNull: null
  },

  settingsNavigation: {
    setVisible: true,
    log: () => ({ id: /** @type {const} */ ("log.started") }),
    page: /** @type {const} */ ("settings"),
    expectedPage: /** @type {const} */ ("settings"),
    pageSettings: "settings",
    navigate: /** @type {const} */ ("jobs"),
    observed: /** @type {const} */ (true),
    navigateSettings: /** @type {const} */ ("settings"),
    navigateLogs: /** @type {const} */ ("logs"),
    setVisibleDisabled: false
  }
};
