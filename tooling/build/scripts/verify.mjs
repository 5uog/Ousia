/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { requirePath } from "../../repository/src/paths.mjs";
import { readJson, PRODUCT_NAME } from "../../repository/src/manifest.mjs";
import { BUILD_CONFIG, ICON, MIN_ICON_SIZE } from "../config/packaging.mjs";
import { MANIFEST_PATH } from "../../repository/config/paths.mjs";
import { verified } from "../../messages/src/report.mjs";

const manifest = readJson(MANIFEST_PATH);
const png = readFileSync(requirePath(ICON));
assert.ok(png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])));
assert.ok(png.readUInt32BE(16) >= MIN_ICON_SIZE && png.readUInt32BE(20) >= MIN_ICON_SIZE, ICON);
assert.equal(BUILD_CONFIG.productName, manifest.productName);
assert.equal(BUILD_CONFIG.appId, readJson("src/config/app/data/identity.json").appId);
assert.equal(BUILD_CONFIG.nsis.shortcutName, PRODUCT_NAME);
assert.equal(BUILD_CONFIG.publish, null);
assert.deepEqual(BUILD_CONFIG.win.target, [
  {
    target: "nsis",
    arch: ["x64"]
  }
]);
verified("tooling.verify.build");
