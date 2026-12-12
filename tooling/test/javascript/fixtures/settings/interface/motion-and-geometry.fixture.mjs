/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const motionAndGeometryCases = {
  settingsPresentation: {
    pauseInactive: true,
    syncReducedMotion: "yes",
    pauseInactiveYes: "yes",
    expectedScrollbars: /** @type {const} */ ("always"),
    scrollbars: "auto",
    expectedScrollbarsAuto: /** @type {const} */ ("auto"),
    statusBar: "yes",
    legacyVisibilityCases: () => [true, false],
    syncReducedMotionDisabled: false,
    joinSecond: "presentation.sqlite",
    at: -1,
    expectedId: /** @type {const} */ ("log.interface.saved"),
    idCases: () => ["ui.interface.pauseInactive", "ui.interface.syncReducedMotion"],
    expectedIdLogInterfaceApplied: /** @type {const} */ ("log.interface.applied")
  },

  settingsGeometryObservation: {
    push: "rect",
    returnedValue: () => ({ width: 100, height: 40 }),
    innerWidth: 800,
    innerHeight: 600,
    pushDisconnect: "disconnect",
    compileFunctionSecond: () => ["exports", "window", "ResizeObserver", "getComputedStyle"],
    pushStyle: "style",
    returnedValueWidth: () => ({ width: "100px" }),
    pushReadFirst: "read-first",
    expectedWidth: /** @type {const} */ (100),
    expectedWidthValue100px: /** @type {const} */ ("100px"),
    pushWriteFirst: "write-first",
    pushReadAfterWrite: "read-after-write",
    expectedHeight: /** @type {const} */ (40),
    registerSecond: () => ({ resize: true }),
    pushReadSecond: "read-second",
    pushWriteSecond: "write-second",
    get: "resize",
    expectedEvents: () => ["read-first", "rect", "style", "read-second", "write-first", "write-second", "read-after-write", "rect"],
    length: 0,
    expectedBlockSize: /** @type {const} */ (40),
    observeSecond: "border-box",
    borderBoxSize: () => [
      { inlineSize: 100, blockSize: 40 }
    ],
    expectedEvents2: () => [],
    expectedEvents3: () => ["disconnect"],
    footerHeight: 38,
    expectedGet: /** @type {const} */ ("38px"),
    footerHeightValue545: 54.5,
    at: -1,
    inlineSize: 100,
    expectedGetValue545px: /** @type {const} */ ("54.5px")
  },

  settingsWorkspaceScroll: {
    children: () => [
      {}
    ],
    scrollLeft: 0,
    scrollTop: 0,
    scrollWidth: 600,
    scrollHeight: 900,
    clientWidth: 300,
    clientHeight: 400,
    offsetWidth: 311,
    borderLeftWidth: "1px",
    borderRightWidth: "1px",
    overflowX: "auto",
    overflowY: "auto",
    getPropertyValue: "9px",
    getPropertyValueEmpty: "",
    compileFunctionSecond: () => ["exports", "require", "MutationObserver"],
    expectedGet: /** @type {const} */ ("300px"),
    expectedGetValue500px: /** @type {const} */ ("500px"),
    expectedGetValue10px: /** @type {const} */ ("10px"),
    expectedGetValue9px: /** @type {const} */ ("9px"),
    expectedSize: /** @type {const} */ (3),
    scrollTopValue120: 120,
    scrollLeftValue70: 70,
    event: "scroll",
    expectedScrollTop: /** @type {const} */ (120),
    expectedScrollLeft: /** @type {const} */ (70),
    scrollTopValue260: 260,
    scrollLeftValue150: 150,
    expectedScrollTopValue260: /** @type {const} */ (260),
    expectedScrollLeftValue150: /** @type {const} */ (150),
    children2: () => [
      {}
    ],
    scrollHeightValue700: 700,
    scrollWidthValue300: 300,
    type: "childList",
    expectedGetValue0px: /** @type {const} */ ("0px"),
    scrollTopValue40: 40
  },

  settingsAnchorObservation: {
    sectionHeight: 120,
    clientTop: 0,
    parentElement: () => ({}),
    querySelector: null,
    top: 20,
    style: () => ({ scrollPaddingTop: "16px" }),
    expectedSelected: () => ["general"],
    scrollOffset: 240,
    expectedSelected2: () => ["general", "interface"],
    expectedLength: /** @type {const} */ (2),
    sectionHeightValue160: 160,
    expectedSelected3: () => ["general", "interface", "window"],
    scrollOffsetValue2400: 2400,
    at: -1,
    expectedAt: /** @type {const} */ ("debug"),
    settingsCategoryTarget: "debug"
  },

  settingsMotionScale: {
    uiAnimations: true,
    uiAnimationsDisabled: false,
    motionScaleSecond: true,
    isAnimationSpeed: 0,
    pauseInactiveCases: () => [false, true],
    syncReducedMotionCases: () => [false, true],
    activeCases: () => [false, true],
    reducedMotionCases: () => [false, true],
    expectedNativeMotionScale: /** @type {const} */ (0),
    expectedNativeMotionScaleValue1: /** @type {const} */ (1),
    motionScale: () => ({ uiAnimations: false, animationSpeed: 1 }),
    motionScaleUiAnimationsAnimationSpeed: () => ({ uiAnimations: true, animationSpeed: 1 }),
    expectedMotionScale: /** @type {const} */ (0),
    expectedMotionScaleValue1: /** @type {const} */ (1)
  },

  settingsSplashMotion: {
    replace: () => /\.ts$/u,
    replaceSecond: ".js",
    width: 0,
    height: 0,
    metadata: () => ({ width: 1, height: 1, frameCount: 2 }),
    tracks: () => ({
      selectedTrack: { repetitionCount: 0 }
    }),
    duration: 100000,
    compileFunctionSecond: () => ["exports", "require", "window", "document"],
    arrayBuffer: 0,
    prepareSplashGifSecond: 1,
    prepareSplashGifThird: /** @type {const} */ ("infinite"),
    prepareSplashGifFifth: true,
    expectedDrawn: () => [0],
    expectedEvents: () => [],
    expectedDrawn2: () => [0, 1]
  },

  settingsNativeFade: {
    fadeSecond: 0,
    fadeThird: 1,
    fadeFourth: 0,
    at: -1,
    fadeFourthValue100: 100,
    applicationFailure: () => ({ id: /** @type {const} */ ("error.desktop.apply") })
  }
};
