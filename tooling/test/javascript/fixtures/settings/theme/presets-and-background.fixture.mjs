/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const presetsAndBackgroundCases = {
  settingsThemePresetLifecycle: { name: /** @type {const} */ ("Sample"), action: "save", actionDuplicate: "duplicate", actionRename: "rename", nameSampleCopy: "Sample copy", actionApply: "apply", actionDelete: "delete", expectedName: /** @type {const} */ ("Sample copy"), selected: null },

  settingsThemeManagedBackground: {
    joinSecond: "ousia-theme-",
    from: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aAxoAAAAASUVORK5CYII=",
    expectedThemeImageDimensions: () => ({ width: 1, height: 1 }),
    fill: 0,
    joinSecondRelocated: "relocated"
  },

  settingsBackgroundPreviewReuse: {
    from: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aAxoAAAAASUVORK5CYII=",
    name: "fixture.png",
    id: "first",
    applicationFailure: () => ({ id: /** @type {const} */ ("error.splash.image.invalid") }),
    ok: true,
    slice: 0,
    returnedValue: () => ({
      ok: true,
      value: {
        bitmap: {}
      }
    }),
    compileFunctionSecond: () => ["exports", "require", "document", "Image", "URL"],
    cursor: 0,
    useAppearanceImageSecond: /** @type {const} */ ("splashImage"),
    splice: 0,
    first: () => ({ width: 128, height: 256 }),
    second: () => ({ width: 256, height: 128 }),
    idSecond: "second",
    expectedReads: /** @type {const} */ (2),
    expectedChunks: /** @type {const} */ (2),
    expectedLength: /** @type {const} */ (3),
    idThird: "third",
    expectedError: /** @type {const} */ ("error.splash.image.invalid"),
    expectedId: /** @type {const} */ ("error.splash.image.invalid"),
    expectedReadsValue4: /** @type {const} */ (4),
    expectedChunksValue3: /** @type {const} */ (3),
    render: null,
    expectedLengthValue5: /** @type {const} */ (5)
  },

  settingsThemeBackgroundGif: {
    selectedTrack: () => ({ frameCount: 2 }),
    complete: true,
    displayWidth: 32,
    displayHeight: 24,
    duration: 100000,
    compileFunctionSecond: () => ["exports", "require", "ImageDecoder", "createImageBitmap"],
    applicationFailure: () => ({ id: /** @type {const} */ ("error.app.icon.decode_failed") }),
    decodeTimedGifFrameSecond: 0,
    expectedDuration: /** @type {const} */ (100000),
    decodeTimedGifFrameSecondValue1: 1,
    expectedImageClosed: /** @type {const} */ (2),
    fileSecond: "",
    expectedDecoderClosed: /** @type {const} */ (2),
    encodeBackgroundGifSecond: 0,
    encodeBackgroundGifThird: true,
    encodeBackgroundGifSecondValue1: 1,
    encodeBackgroundGifThirdDisabled: false,
    metadata: () => ({ width: 32, height: 24, frameCount: 2 }),
    frame: 0,
    animated: true,
    frameValue1: 1,
    animatedDisabled: false,
    encodeBackgroundGifSecond2: -1,
    encodeBackgroundGifSecondValue2: 2,
    slice: 0,
    sliceSecond: -1,
    joinSecond: "ousia-theme-",
    action: /** @type {const} */ ("save"),
    name: "GIF",
    expectedParams: () => ({ frame: 2 }),
    expectedGifSelection: () => ({ frame: 1, animated: false }),
    expectedGifSelectionFrameAnimated: () => ({ frame: 0, animated: true }),
    joinSecondRelocated: "relocated",
    backgroundImage: null
  },

  settingsThemeTransferValidation: { name: "Sample", backgroundPng: null, backgroundImage: "../outside.png", extra: true, backgroundPngOutsidePng: "../outside.png", encodeBackgroundGifSecond: 1, encodeBackgroundGifThird: false, backgroundAsset: "../outside.gif", backgroundAssetNull: null },

  settingsThemeContrastLayer: {
    updateThemeSecond: () => ({
      theme: "custom",
      customTheme: {
        base: "dark",
        colors: { background: "#123abc" }
      }
    }),
    updateThemeSecondHighContrast: () => ({ highContrast: true }),
    baseCases: () => ["light", "dark"],
    roleCases: () => ["text-primary", "text-secondary", "accent", "gain-positive", "gain-negative"],
    updateThemeSecond2: () => ({ highContrast: false })
  }
};
