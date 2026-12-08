/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BUILD_PATHS } from "../../../build/config/paths.mjs";
import { SVG_ASSET } from "../../../repository/config/image-formats.mjs";
import { readJson } from "../../../repository/src/metadata/manifest.mjs";
import { requirePath } from "../../../repository/src/filesystem/paths.mjs";
import { verifySvgAssets } from "../../../quality/src/svg-assets.mjs";
import { writeOutputs } from "../../../png-to-svg/src/output-writer.mjs";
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
