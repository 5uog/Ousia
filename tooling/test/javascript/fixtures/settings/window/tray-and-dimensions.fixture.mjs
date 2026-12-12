/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const trayAndDimensionsCases = {
  settingsTray: {
    destroyed: false,
    expectedActiveTrayCount: 1,
    expectedRevealCount: 1,
    expectedQuitCount: 1,
    quitMenuIndex: 2,
    image: null,
    menu: () => [],
    resize: () => ({}),
    setVisible: true,
    language: /** @type {const} */ ("ja"),
    translate: "ja",
    quitMenuMessage: () => ({ id: "ui.quit" }),
    setVisibleDisabled: false,
    expectedLength: /** @type {const} */ (2)
  },

  settingsNormalBounds: {
    display: () => ({
      id: 1,
      label: "Primary",
      scaleFactor: 1,
      workArea: { x: 0, y: 0, width: 1920, height: 1080 }
    }),
    update: "rememberPosition",
    enableGeometryPersistence: true,
    updateRememberSize: "rememberSize",
    normal: () => ({ x: 25, y: 40, width: 1300, height: 960 }),
    disableGeometryPersistence: false
  },

  settingsDefaultSize: {
    display: () => ({
      id: 1,
      label: "Primary",
      scaleFactor: 1,
      workArea: { x: 0, y: 0, width: 1920, height: 1200 }
    }),
    x: 0,
    y: 0,
    connect: "defaultSize",
    update: "rememberSize",
    enableGeometryPersistence: true,
    requested: () => ({ width: 1600, height: 1000 }),
    updateDefaultSize: "defaultSize",
    expectedStatus: /** @type {const} */ ("applied"),
    expectedTiming: /** @type {const} */ ("immediate"),
    recordEffective: "defaultSize",
    minimum: () => [0, 0],
    manual: () => ({ width: 1700, height: 1100 }),
    get: "defaultSize",
    pendingSize: () => ({ width: 1500, height: 1020 }),
    listenerCount: "resize",
    listenerCountClosed: "closed",
    disableGeometryPersistence: false
  }
};
