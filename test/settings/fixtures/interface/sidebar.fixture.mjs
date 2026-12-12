/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const sidebarCases = {
  settingsSidebarWidth: {
    at: -1,
    expectedId: /** @type {const} */ ("log.interface.saved"),
    failedWidthObservation: () => ({ width: false }),
    expectedIdLogInterfaceFailed: /** @type {const} */ ("log.interface.failed"),
    expectedIdLogSidebarApplied: /** @type {const} */ ("log.sidebar.applied"),
    expectedIdLogSidebarWidthAdjusted: /** @type {const} */ ("log.sidebar.width.adjusted"),
    expectedLength: /** @type {const} */ (2),
    width: 0,
    restoreSidebar: () => ({})
  },

  settingsSidebarPlacement: {
    rightPlacement: () => ({ placement: "right" }),
    expectedPlacement: /** @type {const} */ ("right"),
    at: -1,
    expectedId: /** @type {const} */ ("log.sidebar.applied"),
    placement: "invalid"
  },

  settingsSidebarMode: {
    at: -1,
    unmeasuredWidth: () => ({ width: null }),
    expectedId: /** @type {const} */ ("log.sidebar.applied")
  },

  settingsSidebarCollapse: {
    enableAutoCollapse: () => ({ autoCollapse: true }),
    unmeasuredWidthAndMode: () => ({ width: null, mode: null }),
    at: -1,
    expectedId: /** @type {const} */ ("log.sidebar.applied"),
    autoCollapse: 1,
    autoCollapseEnabled: true,
    autoCollapseDisabled: false,
    fixedIconMode: () => ({ mode: "icons", autoCollapse: false }),
    unmeasuredWidth: () => ({ width: null })
  },

  settingsSidebarOrder: {
    at: -1,
    order: "obsolete",
    firstPosition: 0,
    negativePosition: -1,
    incompleteOrder: () => new Array(3).fill("jobs", 0, 1).fill("logs", 2)
  },

  settingsSidebarHidden: {
    expectedProtectedPages: () => ["settings"],
    at: -1,
    hidden: "obsolete",
    unknownHiddenPages: () => ["obsolete"],
    sparseHiddenPages: () => new Array(1)
  },

  settingsSidebarFavorites: {
    at: -1,
    favorites: "obsolete",
    sparseFavorites: () => new Array(1),
    clearFavorites: () => ({
      favorites: []
    }),
    expectedFavorites: () => []
  }
};
