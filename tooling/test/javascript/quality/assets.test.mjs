/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { PROJECT_ROOT } from "../../../repository/config/paths.mjs";
import { BUILD_PATHS } from "../../../build/config/paths.mjs";
import { SVG_ASSET } from "../../../repository/config/image-formats.mjs";
import { readJson } from "../../../repository/src/metadata/manifest.mjs";
import { absolute, requirePath } from "../../../repository/src/filesystem/paths.mjs";
import { verifySvgAssets } from "../../../quality/src/svg-assets.mjs";
import { writeOutputs } from "../../../png-to-svg/src/output-writer.mjs";
import { syncSvgAssets } from "../../../png-to-svg/src/converter.mjs";
import messages from "../../../messages/src/catalog.cjs";

const { overflow, dragHandle } = readJson(BUILD_PATHS.assetManifest);
const first = `${overflow}${SVG_ASSET.extension}`;
const second = `${dragHandle}${SVG_ASSET.extension}`;
const firstSvg = readFileSync(requirePath(join(BUILD_PATHS.assets, first)), "utf8");
const secondSvg = readFileSync(requirePath(join(BUILD_PATHS.assets, second)), "utf8");

/** @param {(directory: string) => void} run */
function withAssets(run) {
  const directory = mkdtempSync(join(tmpdir(), "ousia-svg-"));

  try {
    writeFileSync(join(directory, first), firstSvg);
    writeFileSync(join(directory, second), secondSvg);
    run(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test(messages.logText("test.assets.standalone"), () => withAssets((directory) => {
  assert.equal(verifySvgAssets(directory, [overflow, dragHandle]), 2);
  assert.throws(() => verifySvgAssets(directory, []));
  assert.throws(() => verifySvgAssets(directory, [overflow, overflow]));
  assert.throws(() => verifySvgAssets(directory, [overflow]));
  assert.throws(() => verifySvgAssets(directory, [overflow, "../escape"]));

  const path = join(directory, first);
  writeFileSync(path, firstSvg.replace("<path", "<image"));
  assert.throws(() => verifySvgAssets(directory, [overflow, dragHandle]));

  rmSync(path);
  assert.throws(() => verifySvgAssets(directory, [overflow, dragHandle]));
}));

test(messages.logText("test.assets.conversion"), () => withAssets((directory) => {
  assert.equal(writeOutputs(directory, [
    { outputName: first, svg: firstSvg }
  ]), 0);
  assert.equal(readFileSync(join(directory, second), "utf8"), secondSvg);
  assert.equal(verifySvgAssets(directory, [overflow, dragHandle]), 2);
}));

test(messages.logText("test.assets.output_paths"), (t) => {
  const artifacts = absolute(BUILD_PATHS.artifacts);
  mkdirSync(artifacts, { recursive: true });
  const directory = mkdtempSync(join(artifacts, "svg-paths-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const sourceRoot = join(directory, "source");
  const outputRoot = join(directory, "output");
  mkdirSync(sourceRoot);
  const source = join(sourceRoot, "fixture.png");
  const output = join(outputRoot, "fixture.svg");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGPkEpH7z8DAwMDEAAUAEdQBP7OwJB0AAAAASUVORK5CYII=", "base64");
  writeFileSync(source, png);
  const lines = [];
  const result = syncSvgAssets({
    sourceRoot,
    outputRoot,
    write: (line) => lines.push(line)
  });
  const sourcePath = relative(PROJECT_ROOT, source).split(sep).join("/");
  const outputPath = relative(PROJECT_ROOT, output).split(sep).join("/");

  assert.equal(result.exitCode, 0);
  assert.equal(result.changed, 1);
  assert.equal(lines[0], messages.logText("tooling.png_to_svg.synced_asset", sourcePath, outputPath, 2, 2, 1));
  assert.equal(verifySvgAssets(outputRoot, ["fixture"]), 1);
  assert.ok(readFileSync(join(PROJECT_ROOT, outputPath), "utf8").includes("<svg"));

  rmSync(output);
  assert.throws(() => verifySvgAssets(outputRoot, ["fixture"]), { message: messages.errorText("tooling.requirement", outputPath) });
});
