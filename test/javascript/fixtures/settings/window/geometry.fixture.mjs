/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const geometryCases = {
  settingsGeometry: {
    primary: () => ({
      id: 1,
      label: "Primary",
      scaleFactor: 1,
      workArea: { x: 0, y: 0, width: 1920, height: 1080 }
    }),
    secondary: () => ({
      id: 2,
      label: "Secondary",
      scaleFactor: 2,
      workArea: { x: -1600, y: -200, width: 1600, height: 1000 }
    }),
    previousDisplaySelection: "previous",
    primaryDisplaySelection: "primary",
    missingPreviousDisplay: null,
    offscreenPosition: () => ({ x: -2000, y: 200 }),
    x: -1600,
    y: -160,
    small: () => ({ x: 0, y: 0, width: 800, height: 600 }),
    unrememberedPosition: null,
    savedPositionOnly: () => ({
      position: { x: -20, y: 30 }
    }),
    restoredPositionOnly: () => ({
      ok: true,
      value: {
        position: { x: -20, y: 30 },
        size: null,
        displayId: null
      }
    })
  }
};
