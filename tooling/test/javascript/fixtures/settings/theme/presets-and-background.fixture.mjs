/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const presetsAndBackgroundCases = {
  settingsThemePresetLifecycle: { name: /** @type {const} */ ("Sample"), action: "save", actionDuplicate: "duplicate", actionRename: "rename", nameSampleCopy: "Sample copy", actionApply: "apply", actionDelete: "delete", expectedName: /** @type {const} */ ("Sample copy"), selected: null },

  sparsePresetLibrary: () => ({ selected: null, entries: new Array(1) }),

  settingsThemeManagedBackground: {
    temporaryThemeScope: "ousia-theme-",
    from: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aAxoAAAAASUVORK5CYII=",
    expectedThemeImageDimensions: () => ({ width: 1, height: 1 }),
    fill: 0,
    relocatedDirectory: "relocated"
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
    previewModuleParameters: () => ["exports", "require", "document", "Image", "URL"],
    cursor: 0,
    splashImageField: /** @type {const} */ ("splashImage"),
    splice: 0,
    first: () => ({ width: 128, height: 256 }),
    second: () => ({ width: 256, height: 128 }),
    expectedReadsAfterResize: 1,
    expectedChunksAfterResize: 1,
    expectedReadFailureCount: 1,
    replacementImageId: "second",
    expectedReads: /** @type {const} */ (2),
    expectedChunks: /** @type {const} */ (2),
    expectedLength: /** @type {const} */ (3),
    retryImageId: "third",
    expectedError: /** @type {const} */ ("error.splash.image.invalid"),
    expectedId: /** @type {const} */ ("error.splash.image.invalid"),
    expectedReadsAfterRetry: /** @type {const} */ (4),
    expectedChunksAfterRetry: /** @type {const} */ (3),
    render: null,
    expectedRevocationsAfterClear: /** @type {const} */ (5)
  },

  settingsThemeBackgroundGif: {
    selectedTrack: () => ({ frameCount: 2 }),
    complete: true,
    displayWidth: 32,
    displayHeight: 24,
    duration: 100000,
    decoderModuleParameters: () => ["exports", "require", "ImageDecoder", "createImageBitmap"],
    applicationFailure: () => ({ id: /** @type {const} */ ("error.app.icon.decode_failed") }),
    firstDecodedFrameIndex: 0,
    expectedDuration: /** @type {const} */ (100000),
    failedDecodeFrameIndex: 1,
    expectedDetachedBufferLength: 0,
    expectedImageClosedAfterDecode: 1,
    expectedDecoderClosedAfterDecode: 1,
    expectedImageClosed: /** @type {const} */ (2),
    unnamedGifFilename: "",
    expectedDecoderClosed: /** @type {const} */ (2),
    animatedFrameIndex: 0,
    animatedPlayback: true,
    animatedAssetHeader: () => [79, 117, 115, 105, 97, 66, 71, 49, 0, 0, 0, 0, 1],
    stillAssetHeader: () => [79, 117, 115, 105, 97, 66, 71, 49, 0, 0, 0, 1, 0],
    stillFrameIndex: 1,
    stillPlayback: false,
    metadata: () => ({ width: 32, height: 24, frameCount: 2 }),
    frame: 0,
    animated: true,
    expectedStillFrameIndex: 1,
    animatedDisabled: false,
    negativeFrameIndex: -1,
    outOfRangeFrameIndex: 2,
    slice: 0,
    truncatedAssetEnd: -1,
    temporaryThemeScope: "ousia-theme-",
    action: /** @type {const} */ ("save"),
    name: "GIF",
    expectedParams: () => ({ frame: 2 }),
    expectedGifSelection: () => ({ frame: 1, animated: false }),
    expectedGifSelectionFrameAnimated: () => ({ frame: 0, animated: true }),
    relocatedDirectory: "relocated",
    backgroundImage: null
  },

  settingsThemeTransferValidation: { name: "Sample", backgroundPng: null, backgroundImage: "../outside.png", extra: true, backgroundPngOutsidePng: "../outside.png", selectedGifFrame: 1, stillPlayback: false, backgroundAsset: "../outside.gif", backgroundAssetNull: null },

  settingsThemeContrastLayer: {
    customBackgroundTheme: () => ({
      theme: "custom",
      customTheme: {
        base: "dark",
        colors: { background: "#123abc" }
      }
    }),
    enableHighContrast: () => ({ highContrast: true }),
    baseCases: () => ["light", "dark"],
    roleCases: () => ["text-primary", "text-secondary", "accent", "gain-positive", "gain-negative"],
    disableHighContrast: () => ({ highContrast: false })
  }
};
