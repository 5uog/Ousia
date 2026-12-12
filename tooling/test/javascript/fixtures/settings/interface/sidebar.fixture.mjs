/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const sidebarCases = {
  settingsSidebarWidth: {
    at: -1,
    expectedId: /** @type {const} */ ("log.interface.saved"),
    observeSidebarThird: () => ({ width: false }),
    expectedIdLogInterfaceFailed: /** @type {const} */ ("log.interface.failed"),
    expectedIdLogSidebarApplied: /** @type {const} */ ("log.sidebar.applied"),
    expectedIdLogSidebarWidthAdjusted: /** @type {const} */ ("log.sidebar.width.adjusted"),
    expectedLength: /** @type {const} */ (2),
    width: 0,
    restoreSidebar: () => ({})
  },

  settingsSidebarPlacement: {
    changeSidebarSecond: () => ({ placement: "right" }),
    expectedPlacement: /** @type {const} */ ("right"),
    at: -1,
    expectedId: /** @type {const} */ ("log.sidebar.applied"),
    placement: "invalid"
  },

  settingsSidebarMode: {
    at: -1,
    observeSidebarThird: () => ({ width: null }),
    expectedId: /** @type {const} */ ("log.sidebar.applied")
  },

  settingsSidebarCollapse: {
    changeSidebarSecond: () => ({ autoCollapse: true }),
    observeSidebarThird: () => ({ width: null, mode: null }),
    at: -1,
    expectedId: /** @type {const} */ ("log.sidebar.applied"),
    autoCollapse: 1,
    autoCollapseEnabled: true,
    autoCollapseDisabled: false,
    changeSidebarSecondModeAutoCollapse: () => ({ mode: "icons", autoCollapse: false }),
    observeSidebarThirdWidth: () => ({ width: null })
  },

  settingsSidebarOrder: { at: -1, order: "obsolete", moveSidebarItemThird: 0, moveSidebarItemThird2: -1 },

  settingsSidebarHidden: {
    expectedProtectedPages: () => ["settings"],
    at: -1,
    hidden: "obsolete",
    hidden2: () => ["obsolete"]
  },

  settingsSidebarFavorites: {
    at: -1,
    favorites: "obsolete",
    changeSidebarSecond: () => ({
      favorites: []
    }),
    expectedFavorites: () => []
  }
};
