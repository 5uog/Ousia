/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../shared/messages/cli-language.mjs";

import assert from "node:assert/strict";
import { createPublicKey } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { CURRENT_STAGE, STAGES } from "../../../shared/repository/config/stage.mjs";
import { absolute, requirePath } from "../../../shared/repository/filesystem/paths.mjs";
import { readJson } from "../../../shared/repository/metadata/manifest.mjs";
import { PRODUCT_NAME, PRODUCT_VERSION_PATTERN, RELEASE_SOURCE } from "../../../shared/repository/config/manifest.mjs";
import { BUILD_PATHS, WORKER_LAYOUT } from "../config/paths.mjs";
import { BUILD_PROCESS_POLICY } from "../config/process.mjs";
import { BUILD_CONFIG, DISTRIBUTION_PLATFORMS, ICON, MIN_ICON_SIZE, MSI_SCRIPT_PATHS, RELEASE_NOTES_PATH, WINDOWS_PROGRAMS_SCRIPT } from "../config/packaging.mjs";
import { LICENCE_RESOURCES, PKG_LICENCE } from "../config/licensing.mjs";
import { PNG_STRUCTURE, SVG_ASSET } from "../../../shared/repository/config/image-formats.mjs";
import { MANIFEST_PATH } from "../../../shared/repository/config/paths.mjs";
import { verifySoundAssets } from "../desktop/sounds.mjs";
import { pending, verified } from "../../../shared/messages/report.mjs";

import { parseReleaseHeading } from "../../../../src/helpers/version.ts";
import messages from "../../../shared/messages/catalog.cjs";

const manifest = readJson(MANIFEST_PATH);
const png = readFileSync(requirePath(ICON));
assert.ok(png.subarray(0, PNG_STRUCTURE.signature.length).equals(Buffer.from(PNG_STRUCTURE.signature)));
assert.ok(png.readUInt32BE(PNG_STRUCTURE.signature.length + PNG_STRUCTURE.chunkHeaderBytes + PNG_STRUCTURE.header.widthOffset) >= MIN_ICON_SIZE && png.readUInt32BE(PNG_STRUCTURE.signature.length + PNG_STRUCTURE.chunkHeaderBytes + PNG_STRUCTURE.header.heightOffset) >= MIN_ICON_SIZE, ICON);

assert.equal(typeof manifest.version, "string");
assert.match(manifest.version, PRODUCT_VERSION_PATTERN);

assert.equal(createPublicKey(RELEASE_SOURCE.signaturePublicKey).asymmetricKeyType, "ed25519");

assert.equal(BUILD_CONFIG.productName, manifest.productName);
assert.equal(manifest.main, BUILD_PATHS.mainOutput);
assert.equal(BUILD_CONFIG.appId, readJson(BUILD_PATHS.identity).appId);
assert.equal(manifest.desktopName, BUILD_CONFIG.appId);
assert.equal(BUILD_CONFIG.nsis.shortcutName, PRODUCT_NAME);
assert.equal(BUILD_CONFIG.publish, null);
assert.deepEqual(BUILD_CONFIG.fileOptions.files, [`${BUILD_PATHS.appOutput}/**/*`, ICON, MANIFEST_PATH, RELEASE_NOTES_PATH, WINDOWS_PROGRAMS_SCRIPT, ...MSI_SCRIPT_PATHS]);

for (const script of [WINDOWS_PROGRAMS_SCRIPT, ...MSI_SCRIPT_PATHS]) requirePath(script);
requirePath(BUILD_PROCESS_POLICY.queryScript);
assert.ok(parseReleaseHeading(readFileSync(requirePath(RELEASE_NOTES_PATH), "utf8"), manifest.version, RELEASE_SOURCE.tagPrefix, PRODUCT_VERSION_PATTERN), RELEASE_NOTES_PATH);

for (const file of Object.values(LICENCE_RESOURCES.documents)) requirePath(file);
requirePath(PKG_LICENCE.hook);

assert.deepEqual(BUILD_CONFIG.fileOptions.extraResources, [
  ...Object.values(LICENCE_RESOURCES.documents).map((file) => ({ from: file, to: file })),
  { from: LICENCE_RESOURCES.notices, to: LICENCE_RESOURCES.noticesDestination },
  {
    from: BUILD_PATHS.workerOutput,
    to: WORKER_LAYOUT.resourceDirectory,
    filter: [WORKER_LAYOUT.executable, `${WORKER_LAYOUT.executable}.exe`]
  }
]);
for (const key of ["files", "extraResources", "extraFiles"]) assert.ok(!Object.hasOwn(BUILD_CONFIG, key), key);

assert.equal(BUILD_CONFIG.asar, true);
assert.equal(BUILD_CONFIG.win.icon, ICON);

assert.equal(BUILD_CONFIG.electronFuses.runAsNode, false);
assert.equal(BUILD_CONFIG.electronFuses.enableNodeOptionsEnvironmentVariable, false);
assert.equal(BUILD_CONFIG.electronFuses.enableNodeCliInspectArguments, false);
assert.equal(BUILD_CONFIG.electronFuses.enableEmbeddedAsarIntegrityValidation, true);
assert.equal(BUILD_CONFIG.electronFuses.onlyLoadAppFromAsar, true);

assert.deepEqual(BUILD_CONFIG.win.target, [
  {
    target: "nsis",
    arch: ["x64"]
  },
  {
    target: "msi",
    arch: ["x64"]
  }
]);

assert.deepEqual(BUILD_CONFIG.mac.target, [
  {
    target: "pkg",
    arch: ["x64", "arm64"]
  }
]);

assert.deepEqual(BUILD_CONFIG.linux.target, [
  {
    target: "AppImage",
    arch: ["x64", "arm64"]
  }
]);
for (const { key } of Object.values(DISTRIBUTION_PLATFORMS)) {
  assert.equal(BUILD_CONFIG[key].icon, ICON);
  assert.ok(BUILD_CONFIG[key].artifactName.includes("${arch}"));
}
if (existsSync(absolute(BUILD_PATHS.main)) || CURRENT_STAGE >= STAGES.desktop) {
  for (const path of [BUILD_PATHS.main, BUILD_PATHS.preload, BUILD_PATHS.splashPreload, BUILD_PATHS.renderer, BUILD_PATHS.splashRenderer, BUILD_PATHS.document, BUILD_PATHS.styles, BUILD_PATHS.styleDefinitions, BUILD_PATHS.desktopFiles, BUILD_PATHS.assetManifest]) requirePath(path);
  const assets = readJson(BUILD_PATHS.assetManifest);
  const files = readJson(BUILD_PATHS.desktopFiles);
  const definitionsPrefix = `${files.styleDirectory}/${files.styleDefinitionsDirectory}/`;
  const stylesPrefix = `${files.styleDirectory}/`;
  for (const file of [...files.desktopStyles, ...files.splashStyles]) {
    const definition = file.startsWith(definitionsPrefix);
    const directory = definition ? BUILD_PATHS.styleDefinitions : BUILD_PATHS.styles;
    requirePath(`${directory}/${file.slice((definition ? definitionsPrefix : stylesPrefix).length)}`);
  }

  for (const stem of Object.values(assets)) requirePath(`${BUILD_PATHS.assets}/${stem}${SVG_ASSET.extension}`);
  verifySoundAssets();
} else {
  pending(messages.logText("tooling.pending.desktop", BUILD_PATHS.main));
}
if (CURRENT_STAGE >= STAGES.native) requirePath(BUILD_PATHS.native);
verified("tooling.verify.build");
