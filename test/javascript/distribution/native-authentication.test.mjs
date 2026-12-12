/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { test } from "node:test";
import { distribution } from "../../../tooling/build/src/distribution/distribution.mjs";
import { nativeSigningConfiguration, nativeSigningEnvironment, nativeSigningPolicy, requireNativeAuthentication } from "../../../tooling/build/src/distribution/authentication/policy.mjs";
import { verifyNativeAuthentication } from "../../../tooling/build/src/distribution/authentication/verify.mjs";
import { verifyWindowsAuthentication } from "../../../tooling/build/src/distribution/authentication/windows.mjs";
import { verifyMacAuthentication } from "../../../tooling/build/src/distribution/authentication/macos.mjs";
import { nativeSigningFixture as fixture } from "../fixtures/config/native-signing.fixture.mjs";
import messages from "../../../tooling/messages/src/catalog.cjs";
import { nativeAuthenticationCases as testData } from "../fixtures/distribution/native-authentication.fixture.mjs";

const windowsEnvironment = { OUSIA_NATIVE_RELEASE: testData.setup.nativeReleaseFlag, ...fixture.windowsPolicyEnvironment, OUSIA_WINDOWS_SIGNER_SHA1: fixture.windows.thumbprint.toLowerCase() };
const macEnvironment = { OUSIA_NATIVE_RELEASE: testData.setup.nativeReleaseFlag, ...fixture.macPolicyEnvironment, APPLE_ID: testData.setup.appleAccount, APPLE_APP_SPECIFIC_PASSWORD: testData.setup.appleApplicationPassword };

test(messages.logText("test.distribution.native-signing-policy"), () => {
  const samples = testData.distributionNativeSigningPolicy;
  for (const platform of samples.platformCases()) {
    const target = distribution(/** @type {NodeJS.Platform} */ (platform), samples.x64Architecture);
    assert.equal(nativeSigningPolicy(platform, samples.developmentEnvironment()), null);
    assert.deepEqual(nativeSigningConfiguration(target, samples.developmentPolicy, samples.developmentConfigurationEnvironment()), target.configuration);
  }

  const freeEnvironment = samples.freeEnvironment();
  const supplied = { ...freeEnvironment, CSC_LINK: samples.emptyCertificateLink, CSC_INSTALLER_LINK: samples.blankInstallerCertificateLink, WIN_CSC_LINK: samples.emptyWindowsCertificateLink, CSC_IDENTITY_AUTO_DISCOVERY: samples.disabledIdentityDiscovery, CSC_KEY_PASSWORD: samples.emptyCertificatePassword };
  const sanitized = nativeSigningEnvironment(supplied);
  assert.deepEqual(sanitized, { ...freeEnvironment, CSC_IDENTITY_AUTO_DISCOVERY: samples.disabledIdentityDiscovery, CSC_KEY_PASSWORD: samples.emptyCertificatePassword });
  assert.equal(supplied.CSC_LINK, samples.expectedEmptyCertificateLink);
  assert.equal(supplied.CSC_INSTALLER_LINK, samples.expectedBlankInstallerCertificateLink);
  assert.equal(supplied.WIN_CSC_LINK, samples.expectedEmptyWindowsCertificateLink);
  assert.deepEqual(nativeSigningEnvironment(freeEnvironment), freeEnvironment);
  const credentials = samples.credentials();
  assert.deepEqual(nativeSigningEnvironment(credentials), credentials);

  for (const platform of samples.desktopSigningPlatforms()) {
    const target = distribution(/** @type {NodeJS.Platform} */ (platform), samples.x64Architecture);
    const policy = nativeSigningPolicy(platform, freeEnvironment);
    assert.deepEqual(policy, fixture.unsigned);
    assert.deepEqual(nativeSigningPolicy(platform, samples.nativeReleaseEnvironment()), fixture.unsigned);
    assert.deepEqual(verifyNativeAuthentication(target, policy), fixture.unsigned);
    const configuration = nativeSigningConfiguration(target, policy, freeEnvironment);
    assert.equal(Object.hasOwn(configuration, samples.forceCodeSigningKey), false);
    assert.deepEqual(configuration.fileOptions, target.configuration.fileOptions);
    assert.deepEqual(configuration.nsis, target.configuration.nsis);
    assert.deepEqual(configuration.msi, target.configuration.msi);
    assert.deepEqual(configuration.pkg, target.configuration.pkg);
    if (platform === "win32") {
      assert.ok("sign" in configuration.win);
      assert.equal(configuration.win.sign, false);
    } else {
      assert.ok("sign" in configuration.mac && "notarize" in configuration.mac);
      assert.equal(configuration.mac.sign.identity, samples.adHocIdentity);
      assert.equal(configuration.mac.notarize, false);
    }
  }

  assert.throws(() => nativeSigningPolicy(samples.windowsPolicyPlatform, { ...freeEnvironment, OUSIA_WINDOWS_SIGNING_MODE: samples.unsupportedWindowsMode }));
  assert.throws(() => nativeSigningPolicy(samples.macPolicyPlatform, { ...freeEnvironment, OUSIA_MAC_SIGNING_MODE: samples.unsupportedMacMode }));
  assert.throws(() => nativeSigningPolicy(samples.windowsPolicyPlatform, { ...freeEnvironment, OUSIA_WINDOWS_SIGNING_MODE: samples.authenticodeMode }));
  assert.throws(() => nativeSigningPolicy(samples.macPolicyPlatform, { ...freeEnvironment, OUSIA_MAC_SIGNING_MODE: samples.developerIdMode }));
  assert.deepEqual(nativeSigningPolicy(samples.windowsPolicyPlatform, { ...windowsEnvironment, OUSIA_WINDOWS_SIGNING_MODE: samples.unsignedWindowsMode }), fixture.unsigned);
  assert.deepEqual(nativeSigningPolicy(samples.macPolicyPlatform, { ...macEnvironment, OUSIA_MAC_SIGNING_MODE: samples.unsignedMacMode }), fixture.unsigned);
  assert.throws(() => nativeSigningPolicy(samples.windowsPolicyPlatform, { ...windowsEnvironment, OUSIA_WINDOWS_SIGNER_SHA1: samples.invalidThumbprint }));
  const windows = nativeSigningPolicy(samples.windowsPolicyPlatform, windowsEnvironment);
  assert.deepEqual(windows, fixture.windows);
  assert.throws(() => nativeSigningConfiguration(distribution(samples.linuxPlatform, samples.x64Architecture), windows, windowsEnvironment));
  const winTarget = distribution(samples.windowsPlatform, samples.x64Architecture);
  const win = nativeSigningConfiguration(winTarget, windows, windowsEnvironment);
  assert.ok("forceCodeSigning" in win && "sign" in win.win && "signExts" in win.win);
  assert.equal(win.forceCodeSigning, true);
  assert.deepEqual(win.win.sign, { type: samples.windowsSigningTool, signingHashAlgorithms: samples.signingHashAlgorithms(), certificateSha1: fixture.windows.thumbprint });
  assert.deepEqual(win.win.signExts, samples.expectedSignExts());
  assert.deepEqual(win.nsis, winTarget.configuration.nsis);
  assert.deepEqual(win.msi, winTarget.configuration.msi);
  assert.deepEqual(win.fileOptions, winTarget.configuration.fileOptions);
  const fileCertificate = nativeSigningConfiguration(winTarget, windows, { ...windowsEnvironment, WIN_CSC_LINK: samples.windowsCertificateLink });
  assert.ok("sign" in fileCertificate.win);
  assert.ok(fileCertificate.win.sign && typeof fileCertificate.win.sign === "object");
  assert.equal(Object.hasOwn(fileCertificate.win.sign, samples.certificateThumbprintKey), false);

  assert.throws(() => nativeSigningPolicy(samples.macPolicyPlatform, { ...macEnvironment, APPLE_APP_SPECIFIC_PASSWORD: samples.missingApplePassword }));
  assert.throws(() => nativeSigningPolicy(samples.macPolicyPlatform, { ...macEnvironment, OUSIA_MAC_INSTALLER_IDENTITY: fixture.mac.application }));
  assert.throws(() => nativeSigningPolicy(samples.macPolicyPlatform, { ...macEnvironment, APPLE_TEAM_ID: samples.wrongAppleTeam }));
  const mac = nativeSigningPolicy(samples.macPolicyPlatform, macEnvironment);
  assert.deepEqual(mac, fixture.mac);
  const macTarget = distribution(samples.macPlatform, samples.arm64Architecture);
  const config = nativeSigningConfiguration(macTarget, mac, macEnvironment);
  assert.ok("forceCodeSigning" in config && "identity" in config.pkg && "sign" in config.mac && "notarize" in config.mac);
  assert.equal(config.forceCodeSigning, true);
  assert.equal(config.mac.sign.identity, fixture.mac.application.replace(samples.applicationIdentityPrefixPattern(), samples.emptyIdentityPrefix));
  assert.equal(config.mac.sign.hardenedRuntime, true);
  assert.equal(config.mac.notarize, true);
  assert.equal(config.pkg.identity, fixture.mac.installer.replace(samples.installerIdentityPrefixPattern(), samples.emptyIdentityPrefix));
  assert.equal(config.pkg.license, macTarget.configuration.pkg.license);
  assert.deepEqual(config.pkg.productbuild, macTarget.configuration.pkg.productbuild);
  assert.equal(config.pkgDistributionCreated, macTarget.configuration.pkgDistributionCreated);
  assert.deepEqual(config.fileOptions, macTarget.configuration.fileOptions);

  const linux = nativeSigningPolicy(samples.linuxPolicyPlatform, samples.nativeReleaseEnvironment());
  assert.deepEqual(linux, fixture.linux);
  assert.doesNotThrow(() => requireNativeAuthentication(samples.linuxVerificationPlatform, linux));
  assert.throws(() => requireNativeAuthentication(samples.linuxVerificationPlatform, samples.missingAuthentication));
  assert.throws(() => requireNativeAuthentication(samples.linuxVerificationPlatform, fixture.unsigned));
  assert.throws(() => requireNativeAuthentication(samples.windowsVerificationPlatform, linux));
  assert.throws(() => requireNativeAuthentication(samples.macVerificationPlatform, { ...mac, installer: mac.application }));
});

/** @param {ReturnType<typeof distribution>} target */
function stagedTarget(target, root) {
  const staged = { ...target, directory: join(root, target.directory), executable: join(root, target.executable), worker: join(root, target.worker), resources: join(root, target.resources), installers: target.installers.map((file) => join(root, file)) };
  for (const file of [staged.executable, staged.worker, ...staged.installers]) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, basename(file));
  }
  return staged;
}

test(messages.logText("test.distribution.authenticode"), (t) => {
  const samples = testData.distributionAuthenticode;
  const root = mkdtempSync(join(tmpdir(), fixture.scope));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const target = stagedTarget(distribution(samples.windowsPlatform, samples.x64Architecture), root);
  const library = join(target.directory, fixture.nativeLibrary);
  const nested = join(target.resources, fixture.nestedModule);
  const ignored = join(target.resources, fixture.ignoredFile);
  for (const file of [library, nested, ignored]) writeFileSync(file, basename(file));

  const expected = [target.executable, target.worker, ...target.installers, library, nested];
  let invalid = (record) => record;
  const execute = /** @type {typeof import("../../../tooling/repository/src/execution/process.mjs").run} */ (/** @type {unknown} */ ((command, _args, options) => {
    assert.equal(command, samples.powershellCommand);
    const paths = JSON.parse(options.input);
    assert.deepEqual(new Set(paths), new Set(expected));
    const records = paths.map((path) => invalid({ path, status: samples.validSignatureStatus, type: samples.authenticodeSignatureType, thumbprint: fixture.windows.thumbprint, timestamp: samples.timestampPresent }));
    return { stdout: JSON.stringify(records) };
  }));

  verifyWindowsAuthentication(target, fixture.windows, execute);
  for (const changes of [
    samples.hashMismatchResponse(),
    samples.catalogSignatureResponse(),
    samples.missingTimestampResponse(),
    { thumbprint: fixture.wrongThumbprint }
  ]) {
    invalid = (record) => record.path === target.worker ? { ...record, ...changes } : record;
    assert.throws(() => verifyWindowsAuthentication(target, fixture.windows, execute));
  }
  invalid = (record) => record.path === library ? { ...record, status: samples.unsignedStatus } : record;
  assert.throws(() => verifyWindowsAuthentication(target, fixture.windows, execute));
  invalid = (record) => record.path === target.installers[1] ? { ...record, path: target.installers[0] } : record;
  assert.throws(() => verifyWindowsAuthentication(target, fixture.windows, execute));
});

test(messages.logText("test.distribution.developer-id"), (t) => {
  const samples = testData.distributionDeveloperId;
  const root = mkdtempSync(join(tmpdir(), fixture.scope));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const target = stagedTarget(distribution(samples.macPlatform, samples.x64Architecture), root);
  const app = dirname(dirname(target.resources));
  const pkg = target.installers[0];
  const calls = [];
  let identity = fixture.mac.installer;
  let fail = samples.initialFailureSelector;
  const execute = /** @type {typeof import("../../../tooling/repository/src/execution/process.mjs").run} */ (/** @type {unknown} */ ((command, args) => {
    calls.push([command, ...args]);
    if (`${command}:${args.at(samples.lastArgumentIndex)}` === fail) throw new Error();
    return { stdout: command === "pkgutil" ? `Certificate Chain:\n 1. ${identity}\n` : samples.emptyCommandOutput };
  }));

  verifyMacAuthentication(target, fixture.mac, execute);
  assert.ok(calls.some(([command, ...args]) => command === "codesign" && args.includes(samples.deepVerificationArgument) && args.at(samples.lastArgumentIndex) === app));
  assert.ok(calls.some(([command, ...args]) => command === "codesign" && args.some((arg) => arg.includes(fixture.mac.team)) && args.at(samples.lastArgumentIndex) === target.worker));
  for (const file of [app, pkg]) assert.ok(calls.some(([command, ...args]) => command === "xcrun" && args.includes(samples.notarizationValidationArgument) && args.at(samples.lastArgumentIndex) === file));
  assert.ok(calls.some(([command, ...args]) => command === "spctl" && args.includes(samples.installerAssessmentArgument) && args.at(samples.lastArgumentIndex) === pkg));

  identity = fixture.mac.application;
  assert.throws(() => verifyMacAuthentication(target, fixture.mac, execute));
  identity = fixture.mac.installer;
  for (const failure of [`codesign:${target.worker}`, `spctl:${pkg}`, `xcrun:${pkg}`]) {
    fail = failure;
    assert.throws(() => verifyMacAuthentication(target, fixture.mac, execute));
  }
});
