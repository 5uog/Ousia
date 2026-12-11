/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";

import { mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { createSbom } from "../src/distribution/sbom/inventory.mjs";
import { SBOM } from "../config/sbom.mjs";
import { artifactFingerprint } from "../src/distribution/artifact-fingerprint.mjs";
import { signDistribution, signingKeyPath, updateSigner } from "../src/distribution/update-signature.mjs";
import { RELEASE_SOURCE } from "../../repository/config/manifest.mjs";
import { dirname, join } from "node:path";
import { findPackageJSON } from "node:module";
import assert from "node:assert/strict";
import { BUILD_DIRECTORY_REMOVAL, BUILD_METADATA, BUILD_PATHS } from "../config/paths.mjs";
import { nativeSigningConfiguration, nativeSigningEnvironment, nativeSigningPolicy } from "../src/distribution/authentication/policy.mjs";
import { verifyNativeAuthentication } from "../src/distribution/authentication/verify.mjs";
import { distribution } from "../src/distribution/distribution.mjs";
import { LICENCE_RESOURCES } from "../config/licensing.mjs";
import { prepareRuntimeNotices } from "../src/distribution/licensing/notices.mjs";
import { licenceIdentity, prepareLicenceResources } from "../src/distribution/licensing/documents.mjs";
import { preparePkgLicence, verifyPkgLicence } from "../src/distribution/licensing/pkg.mjs";
import { prepareMsiLicence } from "../src/distribution/licensing/msi.mjs";
import { prepareNsisLicence } from "../src/distribution/licensing/nsis.mjs";
import { appImageBuilderArguments } from "../src/distribution/licensing/appimage-routing.mjs";
import { builderArguments } from "../src/distribution/nsis/routing.mjs";
import { absolute, requirePath, displayProjectPath } from "../../repository/src/filesystem/paths.mjs";
import { readJson } from "../../repository/src/metadata/manifest.mjs";
import { run } from "../../repository/src/execution/process.mjs";
import { MANIFEST_PATH, PROJECT_ROOT } from "../../repository/config/paths.mjs";
import { sectionBoundary } from "../../terminal/src/render.mjs";
import messages from "../../messages/src/catalog.cjs";

const target = distribution();
const builderEnvironment = nativeSigningEnvironment();
const nativePolicy = nativeSigningPolicy(target.platform, builderEnvironment);
const signingPath = signingKeyPath();
const signer = signingPath ? updateSigner(signingPath) : null;

const { main } = readJson(MANIFEST_PATH);
if (typeof main !== "string" || !main.startsWith(`${BUILD_PATHS.appOutput}/`)) throw new Error(messages.errorText("tooling.requirement", "package.json main"));
requirePath(main);

const builderPath = findPackageJSON("electron-builder", import.meta.url);
assert.ok(builderPath);

const builder = JSON.parse(readFileSync(builderPath, "utf8"));
assert.equal(builder.name, "electron-builder");

const bin = typeof builder.bin === "string" ? builder.bin : builder.bin?.[builder.name];
if (typeof bin !== "string") throw new Error(messages.errorText("tooling.requirement", "electron-builder bin"));

const executable = requirePath(join(dirname(builderPath), bin));

const path = absolute(BUILD_PATHS.builderConfiguration);
mkdirSync(dirname(path), { recursive: true });
writeFileSync(path, `${JSON.stringify(nativeSigningConfiguration(target, nativePolicy, builderEnvironment), null, BUILD_METADATA.indentation)}\n`);

rmSync(absolute(BUILD_PATHS.distributionReport), { force: true });
for (const file of [...target.installers, target.sbom]) {
  rmSync(absolute(file), { force: true });
  rmSync(absolute(`${file}${RELEASE_SOURCE.signatureSuffix}`), { force: true });
}
rmSync(absolute(target.directory), BUILD_DIRECTORY_REMOVAL);

prepareLicenceResources();
if (target.platform === "win32") {
  prepareNsisLicence();
  prepareMsiLicence();
}
if (target.platform === "darwin") preparePkgLicence();
prepareRuntimeNotices();

sectionBoundary();
const args = ["--projectDir", PROJECT_ROOT, "--config", path, ...target.args];
if (target.platform === "linux") rmSync(absolute(LICENCE_RESOURCES.appImageMarker), { force: true });
run(process.execPath, target.platform === "linux" ? appImageBuilderArguments(executable, args) : builderArguments(executable, args), { env: builderEnvironment });
if (target.platform === "linux") assert.deepEqual(readJson(LICENCE_RESOURCES.appImageMarker), licenceIdentity());
if (target.platform === "darwin") for (const file of target.installers) verifyPkgLicence(file);

const nativeAuthentication = verifyNativeAuthentication(target, nativePolicy);

const manifest = readJson(MANIFEST_PATH);
const files = [];

for (const file of [...target.installers, target.executable, join(target.resources, SBOM.archive), target.worker]) files.push(await artifactFingerprint(file));

for (const [source, destination] of [
  ...Object.values(LICENCE_RESOURCES.documents).map((file) => [file, file]),
  [LICENCE_RESOURCES.notices, LICENCE_RESOURCES.noticesDestination]
]) {
  const expected = await artifactFingerprint(source);
  const actual = await artifactFingerprint(join(target.resources, destination));
  assert.equal(actual.sha256, expected.sha256, destination);
  assert.equal(actual.size, expected.size, destination);
  files.push(actual);
}

const installers = files.filter(({ file }) => target.installers.includes(file));
const bom = await createSbom(manifest.version, target, installers);
writeFileSync(absolute(target.sbom), `${JSON.stringify(bom, null, BUILD_METADATA.indentation)}\n`);
files.push(await artifactFingerprint(target.sbom));

const report = { version: manifest.version, platform: target.platform, arch: target.arch, licence: licenceIdentity(), nativeAuthentication, files };

sectionBoundary();
if (signer) {
  for (const file of await signDistribution(manifest.version, target, report, signer)) {
    report.files.push(await artifactFingerprint(file));
    console.log(messages.logText("tooling.build.update_signed", displayProjectPath(file)));
  }
} else console.warn(messages.logText("tooling.build.update_unsigned"));

writeFileSync(absolute(BUILD_PATHS.distributionReport), `${JSON.stringify(report, null, BUILD_METADATA.indentation)}\n`);
