/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { PROJECT_ROOT } from "../../../tooling/repository/config/paths.mjs";
import { BUILD_PATHS } from "../../../tooling/build/config/paths.mjs";
import { SVG_ASSET } from "../../../tooling/repository/config/image-formats.mjs";
import { readJson } from "../../../tooling/repository/src/metadata/manifest.mjs";
import { absolute, requirePath } from "../../../tooling/repository/src/filesystem/paths.mjs";
import { verifySvgAssets } from "../../../tooling/quality/src/svg-assets.mjs";
import { writeOutputs } from "../../../tooling/png-to-svg/src/output-writer.mjs";
import { syncSvgAssets } from "../../../tooling/png-to-svg/src/converter.mjs";
import messages from "../../../tooling/messages/src/catalog.cjs";
import { assetsCases as testData } from "../fixtures/quality/assets.fixture.mjs";

const { overflow, dragHandle } = readJson(BUILD_PATHS.assetManifest);
const first = `${overflow}${SVG_ASSET.extension}`;
const second = `${dragHandle}${SVG_ASSET.extension}`;
const firstSvg = readFileSync(requirePath(join(BUILD_PATHS.assets, first)), "utf8");
const secondSvg = readFileSync(requirePath(join(BUILD_PATHS.assets, second)), "utf8");

/** @param {(directory: string) => void} run */
function withAssets(run) {
  const directory = mkdtempSync(join(tmpdir(), testData.setup.temporaryPrefix));

  try {
    writeFileSync(join(directory, first), firstSvg);
    writeFileSync(join(directory, second), secondSvg);
    run(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test(messages.logText("test.assets.standalone"), () => withAssets((directory) => {
  assert.equal(verifySvgAssets(directory, [overflow, dragHandle]), testData.assetsStandalone.expectedAssetCount);
  assert.throws(() => verifySvgAssets(directory, testData.assetsStandalone.emptyAssetNames()));
  assert.throws(() => verifySvgAssets(directory, [overflow, overflow]));
  assert.throws(() => verifySvgAssets(directory, [overflow]));
  assert.throws(() => verifySvgAssets(directory, [overflow, testData.assetsStandalone.escapingAssetName]));

  const path = join(directory, first);
  writeFileSync(path, firstSvg.replace(testData.assetsStandalone.validElementTag, testData.assetsStandalone.forbiddenElementTag));
  assert.throws(() => verifySvgAssets(directory, [overflow, dragHandle]));

  rmSync(path);
  assert.throws(() => verifySvgAssets(directory, [overflow, dragHandle]));
}));

test(messages.logText("test.assets.conversion"), () => withAssets((directory) => {
  assert.equal(writeOutputs(directory, [
    { outputName: first, svg: firstSvg }
  ]), 0);
  assert.equal(readFileSync(join(directory, second), "utf8"), secondSvg);
  assert.equal(verifySvgAssets(directory, [overflow, dragHandle]), testData.assetsConversion.expectedAssetCount);
}));

test(messages.logText("test.assets.output_paths"), (t) => {
  const samples = testData.assetsOutputPaths;
  const artifacts = absolute(BUILD_PATHS.artifacts);
  mkdirSync(artifacts, { recursive: true });
  const directory = mkdtempSync(join(artifacts, samples.temporaryPrefix));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const sourceRoot = join(directory, samples.sourceDirectory);
  const outputRoot = join(directory, samples.outputDirectory);
  mkdirSync(sourceRoot);
  const source = join(sourceRoot, samples.inputFilename);
  const output = join(outputRoot, samples.outputFilename);
  const png = Buffer.from(samples.pngBase64, "base64");
  writeFileSync(source, png);
  const lines = [];
  const result = syncSvgAssets({
    sourceRoot,
    outputRoot,
    write: (line) => lines.push(line)
  });
  const sourcePath = relative(PROJECT_ROOT, source).split(sep).join(samples.portableSeparator);
  const outputPath = relative(PROJECT_ROOT, output).split(sep).join(samples.portableSeparator);

  assert.equal(result.exitCode, 0);
  assert.equal(result.changed, 1);
  assert.equal(lines[0], messages.logText("tooling.png_to_svg.synced_asset", sourcePath, outputPath, samples.expectedWidth, samples.expectedHeight, samples.expectedPathCount));
  assert.equal(verifySvgAssets(outputRoot, samples.generatedAssetNames()), 1);
  assert.ok(readFileSync(join(PROJECT_ROOT, outputPath), "utf8").includes(samples.svgOpeningTag));

  rmSync(output);
  assert.throws(() => verifySvgAssets(outputRoot, samples.generatedAssetNames()), { message: messages.errorText("tooling.requirement", outputPath) });
});
