/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const typographyCases = {
  settingsInterfaceScaling: {
    ipcRenderer: () => ({}),
    expectedZoomWrites: () => [],
    projectUiScale: 125,
    expectedProjectUiScale: /** @type {const} */ (125),
    writesAfterIdempotentProjection: () => [1.25],
    effective: 1.25,
    unscaledExternalZoom: 1,
    writesAfterExternalZoomReset: () => [1.25, 1.25],
    alternateSupportedScale: 133,
    expectedAlternateSupportedScale: /** @type {const} */ (133),
    unsupportedScale: 124,
    writesAfterAlternateProjection: () => [1.25, 1.25, 1.33],
    at: -1,
    expectedId: /** @type {const} */ ("log.interface.saved"),
    uiScale: null,
    expectedIdLogInterfaceFailed: /** @type {const} */ ("log.interface.failed"),
    expectedIdLogInterfaceApplied: /** @type {const} */ ("log.interface.applied"),
    aboveMaximumScale: 200,
    uiScaleCases: () => [50, 67, 75, 80, 90, 100, 110, 125, 133, 140, 150, 175],
    legacyBelowMinimumScales: () => [25, 33],
    migratedMinimumScale: 50,
    unsupportedLegacyScale: 26,
    invalidStoredScale: 124,
    expectedUiScale: /** @type {const} */ (125),
    maximumSupportedScale: /** @type {const} */ (175)
  },

  settingsInterfaceFont: {
    fontFamily: "Inter",
    at: -1,
    fontFamilyNull: null,
    expectedId: /** @type {const} */ ("log.interface.failed"),
    expectedIdLogInterfaceApplied: /** @type {const} */ ("log.interface.applied"),
    slice: -2,
    expectedMap: () => ["ui.interface.fontFamily", "ui.interface.numericFont"],
    invalidControlCharacterFontFamily: "\n"
  },

  settingsInterfaceFontSize: { at: -1, expectedId: /** @type {const} */ ("log.interface.applied"), expectedIdLogInterfaceSaved: /** @type {const} */ ("log.interface.saved") },

  settingsInterfaceNumericFont: { at: -1 },

  settingsInterfaceDensity: { at: -1, density: null }
};
