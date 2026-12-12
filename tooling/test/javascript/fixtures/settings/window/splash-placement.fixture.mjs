/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const splashPlacementCases = {
  settingsSplashPlacement: {
    primary: () => ({
      id: 1,
      label: "Primary",
      scaleFactor: 1,
      bounds: { x: 0, y: 0, width: 1920, height: 1080 },
      workArea: { x: 0, y: 0, width: 1920, height: 1040 }
    }),
    secondary: () => ({
      id: 2,
      label: "Secondary",
      scaleFactor: 1.5,
      bounds: { x: -1700, y: -100, width: 1700, height: 1200 },
      workArea: { x: -1700, y: -100, width: 1700, height: 1160 }
    }),
    moves: 0,
    readyEvent: () => ({}),
    backgroundFailed: false,
    nativeMotionScale: 1,
    key: "display",
    toDataURL: "data:image/png;base64,",
    centerPrimary: () => [810, 370],
    centerSecondary: () => [-1000, 330],
    position: null,
    size: null,
    updateDisplay: "previous",
    horizontalPositionKey: "x",
    verticalPositionKey: "y",
    replace: () => /\.ts$/u,
    compiledSourceExtension: ".js",
    name: "fixture.gif",
    frame: 0,
    playSidebar: false,
    call: () => ({}),
    negativeChunkOffset: -1,
    misalignedChunkOffset: 1,
    arrayBuffer: 0
  }
};
