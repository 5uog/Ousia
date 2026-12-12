/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const assetsCases = {
  setup: { joinSecond: "ousia-svg-" },

  assetsStandalone: {
    expectedVerifySvgAssets: /** @type {const} */ (2),
    verifySvgAssetsSecond: () => [],
    verifySvgAssetsSecondEscape: "../escape",
    replace: "<path",
    replaceSecond: "<image"
  },

  assetsConversion: { expectedVerifySvgAssets: /** @type {const} */ (2) },

  assetsOutputPaths: {
    joinSecond: "svg-paths-",
    joinSecondSource: "source",
    joinSecondOutput: "output",
    joinSecondFixturePng: "fixture.png",
    joinSecondFixtureSvg: "fixture.svg",
    from: "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGPkEpH7z8DAwMDEAAUAEdQBP7OwJB0AAAAASUVORK5CYII=",
    join: "/",
    logTextFourth: 2,
    logTextFifth: 2,
    logTextSixth: 1,
    verifySvgAssetsSecond: () => ["fixture"],
    includes: "<svg"
  }
};
