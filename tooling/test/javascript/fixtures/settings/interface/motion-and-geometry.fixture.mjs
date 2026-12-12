/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const motionAndGeometryCases = {
  settingsPresentation: {
    enabledInactivePause: true,
    invalidReducedMotionValue: "yes",
    invalidInactivePauseValue: "yes",
    defaultScrollbarMode: /** @type {const} */ ("always"),
    automaticScrollbarMode: "auto",
    expectedAutomaticScrollbarMode: /** @type {const} */ ("auto"),
    invalidLegacyVisibility: "yes",
    legacyVisibilityCases: () => [true, false],
    disabledReducedMotionSync: false,
    databaseFilename: "presentation.sqlite",
    latestLogIndex: -1,
    savedLogId: /** @type {const} */ ("log.interface.saved"),
    changedSettingLabelIds: () => ["ui.interface.pauseInactive", "ui.interface.syncReducedMotion"],
    appliedLogId: /** @type {const} */ ("log.interface.applied")
  },

  settingsGeometryObservation: {
    rectangleEvent: "rect",
    elementRectangle: () => ({ width: 100, height: 40 }),
    innerWidth: 800,
    innerHeight: 600,
    disconnectEvent: "disconnect",
    coordinatorModuleParameters: () => ["exports", "window", "ResizeObserver", "getComputedStyle"],
    styleReadEvent: "style",
    elementComputedStyle: () => ({ width: "100px" }),
    firstReadEvent: "read-first",
    expectedRectangleWidth: /** @type {const} */ (100),
    expectedComputedWidth: /** @type {const} */ ("100px"),
    firstWriteEvent: "write-first",
    postWriteReadEvent: "read-after-write",
    expectedRectangleHeight: /** @type {const} */ (40),
    resizeRegistration: () => ({ resize: true }),
    secondReadEvent: "read-second",
    secondWriteEvent: "write-second",
    resizeEvent: "resize",
    expectedMeasurementOrder: () => ["read-first", "rect", "style", "read-second", "write-first", "write-second", "read-after-write", "rect"],
    emptyEventCount: 0,
    expectedBorderBlockSize: /** @type {const} */ (40),
    borderBoxObservation: "border-box",
    borderBoxNotification: () => [
      { inlineSize: 100, blockSize: 40 }
    ],
    expectedCachedObservationEvents: () => [],
    expectedDisconnectionEvents: () => ["disconnect"],
    initialFooterHeight: 38,
    initialFooterProjection: /** @type {const} */ ("38px"),
    resizedFooterHeight: 54.5,
    latestObserverIndex: -1,
    footerInlineSize: 100,
    resizedFooterProjection: /** @type {const} */ ("54.5px")
  },

  settingsWorkspaceScroll: {
    initialChildren: () => [
      {}
    ],
    initialScrollLeft: 0,
    initialScrollTop: 0,
    initialScrollWidth: 600,
    initialScrollHeight: 900,
    clientWidth: 300,
    clientHeight: 400,
    offsetWidth: 311,
    borderLeftWidth: "1px",
    borderRightWidth: "1px",
    overflowX: "auto",
    overflowY: "auto",
    scrollbarThickness: "9px",
    missingStyleProperty: "",
    scrollModuleParameters: () => ["exports", "require", "MutationObserver"],
    initialInlineRange: /** @type {const} */ ("300px"),
    initialBlockRange: /** @type {const} */ ("500px"),
    projectedScrollbarWidth: /** @type {const} */ ("10px"),
    projectedScrollbarHeight: /** @type {const} */ ("9px"),
    observedElementCount: /** @type {const} */ (3),
    sourceVerticalOffset: 120,
    sourceHorizontalOffset: 70,
    scrollEvent: "scroll",
    expectedMirroredVerticalOffset: /** @type {const} */ (120),
    expectedMirroredHorizontalOffset: /** @type {const} */ (70),
    scrollbarVerticalOffset: 260,
    scrollbarHorizontalOffset: 150,
    expectedSourceVerticalOffset: /** @type {const} */ (260),
    expectedSourceHorizontalOffset: /** @type {const} */ (150),
    replacementChildren: () => [
      {}
    ],
    resizedScrollHeight: 700,
    resizedScrollWidth: 300,
    childListMutation: "childList",
    collapsedRange: /** @type {const} */ ("0px"),
    postDisconnectVerticalOffset: 40
  },

  settingsAnchorObservation: {
    initialSectionHeight: 120,
    clientTop: 0,
    parentElement: () => ({}),
    missingWorkspaceElement: null,
    workspaceTop: 20,
    workspaceStyle: () => ({ scrollPaddingTop: "16px" }),
    initialSelectionHistory: () => ["general"],
    interfaceScrollOffset: 240,
    interfaceSelectionHistory: () => ["general", "interface"],
    unchangedSelectionCount: /** @type {const} */ (2),
    resizedSectionHeight: 160,
    windowSelectionHistory: () => ["general", "interface", "window"],
    finalCategoryScrollOffset: 2400,
    lastSelectionIndex: -1,
    expectedFinalCategory: /** @type {const} */ ("debug"),
    removedCategory: "debug"
  },

  settingsMotionScale: {
    enabledAnimations: true,
    disabledAnimations: false,
    suppressedMotion: true,
    invalidSpeed: 0,
    pauseInactiveCases: () => [false, true],
    syncReducedMotionCases: () => [false, true],
    activeCases: () => [false, true],
    reducedMotionCases: () => [false, true],
    suppressedNativeScale: /** @type {const} */ (0),
    normalNativeScale: /** @type {const} */ (1),
    disabledMotionPreferences: () => ({ uiAnimations: false, animationSpeed: 1 }),
    enabledMotionPreferences: () => ({ uiAnimations: true, animationSpeed: 1 }),
    suppressedRendererScale: /** @type {const} */ (0),
    normalRendererScale: /** @type {const} */ (1)
  },

  settingsSplashMotion: {
    typescriptExtensionPattern: () => /\.ts$/u,
    compiledExtension: ".js",
    initialCanvasWidth: 0,
    initialCanvasHeight: 0,
    gifMetadata: () => ({ width: 1, height: 1, frameCount: 2 }),
    gifTracks: () => ({
      selectedTrack: { repetitionCount: 0 }
    }),
    frameDuration: 100000,
    playerModuleParameters: () => ["exports", "require", "window", "document"],
    emptyBufferLength: 0,
    playbackSpeed: 1,
    loopPolicy: /** @type {const} */ ("infinite"),
    respectReducedMotion: true,
    initialDrawnFrames: () => [0],
    initialPlaybackEvents: () => [],
    advancedDrawnFrames: () => [0, 1]
  },

  settingsNativeFade: {
    initialOpacity: 0,
    targetOpacity: 1,
    immediateDuration: 0,
    latestOpacityIndex: -1,
    animatedDuration: 100,
    opacityFailure: () => ({ id: /** @type {const} */ ("error.desktop.apply") })
  }
};
