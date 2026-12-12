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
    expectedZoomWrites2: () => [1.25],
    effective: 1.25,
    effectiveValue1: 1,
    expectedZoomWrites3: () => [1.25, 1.25],
    projectUiScaleValue133: 133,
    expectedProjectUiScaleValue133: /** @type {const} */ (133),
    projectUiScaleValue124: 124,
    expectedZoomWrites4: () => [1.25, 1.25, 1.33],
    at: -1,
    expectedId: /** @type {const} */ ("log.interface.saved"),
    uiScale: null,
    expectedIdLogInterfaceFailed: /** @type {const} */ ("log.interface.failed"),
    expectedIdLogInterfaceApplied: /** @type {const} */ ("log.interface.applied"),
    uiScaleValue200: 200,
    uiScaleCases: () => [50, 67, 75, 80, 90, 100, 110, 125, 133, 140, 150, 175],
    uiScaleCases2: () => [25, 33],
    uiScaleValue50: 50,
    uiScaleValue26: 26,
    uiScaleValue124: 124,
    expectedUiScale: /** @type {const} */ (125),
    expectedUiScaleValue175: /** @type {const} */ (175)
  },

  settingsInterfaceFont: {
    fontFamily: "Inter",
    at: -1,
    fontFamilyNull: null,
    expectedId: /** @type {const} */ ("log.interface.failed"),
    expectedIdLogInterfaceApplied: /** @type {const} */ ("log.interface.applied"),
    slice: -2,
    expectedMap: () => ["ui.interface.fontFamily", "ui.interface.numericFont"],
    fontFamily2: "\n"
  },

  settingsInterfaceFontSize: { at: -1, expectedId: /** @type {const} */ ("log.interface.applied"), expectedIdLogInterfaceSaved: /** @type {const} */ ("log.interface.saved") },

  settingsInterfaceNumericFont: { at: -1 },

  settingsInterfaceDensity: { at: -1, density: null }
};
