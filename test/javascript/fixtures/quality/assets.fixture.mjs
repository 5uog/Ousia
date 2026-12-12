/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const assetsCases = {
  setup: { temporaryPrefix: "ousia-svg-" },

  assetsStandalone: {
    expectedAssetCount: /** @type {const} */ (2),
    emptyAssetNames: () => [],
    escapingAssetName: "../escape",
    validElementTag: "<path",
    forbiddenElementTag: "<image"
  },

  assetsConversion: { expectedAssetCount: /** @type {const} */ (2) },

  assetsOutputPaths: {
    temporaryPrefix: "svg-paths-",
    sourceDirectory: "source",
    outputDirectory: "output",
    inputFilename: "fixture.png",
    outputFilename: "fixture.svg",
    pngBase64: "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGPkEpH7z8DAwMDEAAUAEdQBP7OwJB0AAAAASUVORK5CYII=",
    portableSeparator: "/",
    expectedWidth: 2,
    expectedHeight: 2,
    expectedPathCount: 1,
    generatedAssetNames: () => ["fixture"],
    svgOpeningTag: "<svg"
  }
};
