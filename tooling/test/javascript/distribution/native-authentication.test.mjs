/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { test } from "node:test";
import { distribution } from "../../../build/src/distribution/distribution.mjs";
import { nativeSigningConfiguration, nativeSigningEnvironment, nativeSigningPolicy, requireNativeAuthentication } from "../../../build/src/distribution/authentication/policy.mjs";
import { verifyNativeAuthentication } from "../../../build/src/distribution/authentication/verify.mjs";
import { verifyWindowsAuthentication } from "../../../build/src/distribution/authentication/windows.mjs";
import { verifyMacAuthentication } from "../../../build/src/distribution/authentication/macos.mjs";
import { nativeSigningFixture as fixture } from "../fixtures/config/native-signing.fixture.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { nativeAuthenticationCases as testData } from "../fixtures/distribution/native-authentication.fixture.mjs";

const windowsEnvironment = { OUSIA_NATIVE_RELEASE: testData.setup.oUSIANATIVERELEASE, ...fixture.windowsPolicyEnvironment, OUSIA_WINDOWS_SIGNER_SHA1: fixture.windows.thumbprint.toLowerCase() };
const macEnvironment = { OUSIA_NATIVE_RELEASE: testData.setup.oUSIANATIVERELEASE, ...fixture.macPolicyEnvironment, APPLE_ID: testData.setup.aPPLEID, APPLE_APP_SPECIFIC_PASSWORD: testData.setup.aPPLEAPPSPECIFICPASSWORD };

test(messages.logText("test.distribution.native-signing-policy"), () => {
  const samples = testData.distributionNativeSigningPolicy;
  for (const platform of samples.platformCases()) {
    const target = distribution(/** @type {NodeJS.Platform} */ (platform), samples.distributionSecond);
    assert.equal(nativeSigningPolicy(platform, samples.nativeSigningPolicySecond()), null);
    assert.deepEqual(nativeSigningConfiguration(target, samples.nativeSigningConfigurationSecond, samples.nativeSigningConfigurationThird()), target.configuration);
  }

  const freeEnvironment = samples.freeEnvironment();
  const supplied = { ...freeEnvironment, CSC_LINK: samples.cSCLINK, CSC_INSTALLER_LINK: samples.cSCINSTALLERLINK, WIN_CSC_LINK: samples.wINCSCLINK, CSC_IDENTITY_AUTO_DISCOVERY: samples.cSCIDENTITYAUTODISCOVERY, CSC_KEY_PASSWORD: samples.cSCKEYPASSWORD };
  const sanitized = nativeSigningEnvironment(supplied);
  assert.deepEqual(sanitized, { ...freeEnvironment, CSC_IDENTITY_AUTO_DISCOVERY: samples.cSCIDENTITYAUTODISCOVERY, CSC_KEY_PASSWORD: samples.cSCKEYPASSWORD });
  assert.equal(supplied.CSC_LINK, samples.expectedCSCLINK);
  assert.equal(supplied.CSC_INSTALLER_LINK, samples.expectedCSCINSTALLERLINK);
  assert.equal(supplied.WIN_CSC_LINK, samples.expectedWINCSCLINK);
  assert.deepEqual(nativeSigningEnvironment(freeEnvironment), freeEnvironment);
  const credentials = samples.credentials();
  assert.deepEqual(nativeSigningEnvironment(credentials), credentials);

  for (const platform of samples.platformCases2()) {
    const target = distribution(/** @type {NodeJS.Platform} */ (platform), samples.distributionSecond);
    const policy = nativeSigningPolicy(platform, freeEnvironment);
    assert.deepEqual(policy, fixture.unsigned);
    assert.deepEqual(nativeSigningPolicy(platform, samples.nativeSigningPolicySecondOUSIANATIVERELEASE()), fixture.unsigned);
    assert.deepEqual(verifyNativeAuthentication(target, policy), fixture.unsigned);
    const configuration = nativeSigningConfiguration(target, policy, freeEnvironment);
    assert.equal(Object.hasOwn(configuration, samples.hasOwnSecond), false);
    assert.deepEqual(configuration.fileOptions, target.configuration.fileOptions);
    assert.deepEqual(configuration.nsis, target.configuration.nsis);
    assert.deepEqual(configuration.msi, target.configuration.msi);
    assert.deepEqual(configuration.pkg, target.configuration.pkg);
    if (platform === "win32") {
      assert.ok("sign" in configuration.win);
      assert.equal(configuration.win.sign, false);
    } else {
      assert.ok("sign" in configuration.mac && "notarize" in configuration.mac);
      assert.equal(configuration.mac.sign.identity, samples.expectedIdentity);
      assert.equal(configuration.mac.notarize, false);
    }
  }

  assert.throws(() => nativeSigningPolicy(samples.nativeSigningPolicy, { ...freeEnvironment, OUSIA_WINDOWS_SIGNING_MODE: samples.oUSIAWINDOWSSIGNINGMODE }));
  assert.throws(() => nativeSigningPolicy(samples.nativeSigningPolicyDarwin, { ...freeEnvironment, OUSIA_MAC_SIGNING_MODE: samples.oUSIAMACSIGNINGMODE }));
  assert.throws(() => nativeSigningPolicy(samples.nativeSigningPolicy, { ...freeEnvironment, OUSIA_WINDOWS_SIGNING_MODE: samples.oUSIAWINDOWSSIGNINGMODEAuthenticode }));
  assert.throws(() => nativeSigningPolicy(samples.nativeSigningPolicyDarwin, { ...freeEnvironment, OUSIA_MAC_SIGNING_MODE: samples.oUSIAMACSIGNINGMODEDeveloperId }));
  assert.deepEqual(nativeSigningPolicy(samples.nativeSigningPolicy, { ...windowsEnvironment, OUSIA_WINDOWS_SIGNING_MODE: samples.oUSIAWINDOWSSIGNINGMODENone }), fixture.unsigned);
  assert.deepEqual(nativeSigningPolicy(samples.nativeSigningPolicyDarwin, { ...macEnvironment, OUSIA_MAC_SIGNING_MODE: samples.oUSIAMACSIGNINGMODENone }), fixture.unsigned);
  assert.throws(() => nativeSigningPolicy(samples.nativeSigningPolicy, { ...windowsEnvironment, OUSIA_WINDOWS_SIGNER_SHA1: samples.oUSIAWINDOWSSIGNERSHA1 }));
  const windows = nativeSigningPolicy(samples.nativeSigningPolicy, windowsEnvironment);
  assert.deepEqual(windows, fixture.windows);
  assert.throws(() => nativeSigningConfiguration(distribution(samples.distribution, samples.distributionSecond), windows, windowsEnvironment));
  const winTarget = distribution(samples.distributionWin32, samples.distributionSecond);
  const win = nativeSigningConfiguration(winTarget, windows, windowsEnvironment);
  assert.ok("forceCodeSigning" in win && "sign" in win.win && "signExts" in win.win);
  assert.equal(win.forceCodeSigning, true);
  assert.deepEqual(win.win.sign, { type: samples.type, signingHashAlgorithms: samples.signingHashAlgorithms(), certificateSha1: fixture.windows.thumbprint });
  assert.deepEqual(win.win.signExts, samples.expectedSignExts());
  assert.deepEqual(win.nsis, winTarget.configuration.nsis);
  assert.deepEqual(win.msi, winTarget.configuration.msi);
  assert.deepEqual(win.fileOptions, winTarget.configuration.fileOptions);
  const fileCertificate = nativeSigningConfiguration(winTarget, windows, { ...windowsEnvironment, WIN_CSC_LINK: samples.wINCSCLINKTestCertificate });
  assert.ok("sign" in fileCertificate.win);
  assert.ok(fileCertificate.win.sign && typeof fileCertificate.win.sign === "object");
  assert.equal(Object.hasOwn(fileCertificate.win.sign, samples.hasOwnSecondCertificateSha1), false);

  assert.throws(() => nativeSigningPolicy(samples.nativeSigningPolicyDarwin, { ...macEnvironment, APPLE_APP_SPECIFIC_PASSWORD: samples.aPPLEAPPSPECIFICPASSWORD }));
  assert.throws(() => nativeSigningPolicy(samples.nativeSigningPolicyDarwin, { ...macEnvironment, OUSIA_MAC_INSTALLER_IDENTITY: fixture.mac.application }));
  assert.throws(() => nativeSigningPolicy(samples.nativeSigningPolicyDarwin, { ...macEnvironment, APPLE_TEAM_ID: samples.aPPLETEAMID }));
  const mac = nativeSigningPolicy(samples.nativeSigningPolicyDarwin, macEnvironment);
  assert.deepEqual(mac, fixture.mac);
  const macTarget = distribution(samples.distributionDarwin, samples.distributionSecondArm64);
  const config = nativeSigningConfiguration(macTarget, mac, macEnvironment);
  assert.ok("forceCodeSigning" in config && "identity" in config.pkg && "sign" in config.mac && "notarize" in config.mac);
  assert.equal(config.forceCodeSigning, true);
  assert.equal(config.mac.sign.identity, fixture.mac.application.replace(samples.replace(), samples.replaceSecond));
  assert.equal(config.mac.sign.hardenedRuntime, true);
  assert.equal(config.mac.notarize, true);
  assert.equal(config.pkg.identity, fixture.mac.installer.replace(samples.replace2(), samples.replaceSecond));
  assert.equal(config.pkg.license, macTarget.configuration.pkg.license);
  assert.deepEqual(config.pkg.productbuild, macTarget.configuration.pkg.productbuild);
  assert.equal(config.pkgDistributionCreated, macTarget.configuration.pkgDistributionCreated);
  assert.deepEqual(config.fileOptions, macTarget.configuration.fileOptions);

  const linux = nativeSigningPolicy(samples.nativeSigningPolicyLinux, samples.nativeSigningPolicySecondOUSIANATIVERELEASE());
  assert.deepEqual(linux, fixture.linux);
  assert.doesNotThrow(() => requireNativeAuthentication(samples.requireNativeAuthentication, linux));
  assert.throws(() => requireNativeAuthentication(samples.requireNativeAuthentication, samples.requireNativeAuthenticationSecond));
  assert.throws(() => requireNativeAuthentication(samples.requireNativeAuthentication, fixture.unsigned));
  assert.throws(() => requireNativeAuthentication(samples.requireNativeAuthenticationWin32, linux));
  assert.throws(() => requireNativeAuthentication(samples.requireNativeAuthenticationDarwin, { ...mac, installer: mac.application }));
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

  const target = stagedTarget(distribution(samples.distribution, samples.distributionSecond), root);
  const library = join(target.directory, fixture.nativeLibrary);
  const nested = join(target.resources, fixture.nestedModule);
  const ignored = join(target.resources, fixture.ignoredFile);
  for (const file of [library, nested, ignored]) writeFileSync(file, basename(file));

  const expected = [target.executable, target.worker, ...target.installers, library, nested];
  let invalid = (record) => record;
  const execute = /** @type {typeof import("../../../repository/src/execution/process.mjs").run} */ (/** @type {unknown} */ ((command, args, options) => {
    assert.equal(command, samples.expectedCommand);
    const paths = JSON.parse(options.input);
    assert.deepEqual(new Set(paths), new Set(expected));
    const records = paths.map((path) => invalid({ path, status: samples.status, type: samples.type, thumbprint: fixture.windows.thumbprint, timestamp: samples.timestamp }));
    return { stdout: JSON.stringify(records) };
  }));

  verifyWindowsAuthentication(target, fixture.windows, execute);
  for (const changes of [
    samples.testSecond(),
    samples.testSecondType(),
    samples.testSecondTimestamp(),
    { thumbprint: fixture.wrongThumbprint }
  ]) {
    invalid = (record) => record.path === target.worker ? { ...record, ...changes } : record;
    assert.throws(() => verifyWindowsAuthentication(target, fixture.windows, execute));
  }
  invalid = (record) => record.path === library ? { ...record, status: samples.statusNotSigned } : record;
  assert.throws(() => verifyWindowsAuthentication(target, fixture.windows, execute));
  invalid = (record) => record.path === target.installers[1] ? { ...record, path: target.installers[0] } : record;
  assert.throws(() => verifyWindowsAuthentication(target, fixture.windows, execute));
});

test(messages.logText("test.distribution.developer-id"), (t) => {
  const samples = testData.distributionDeveloperId;
  const root = mkdtempSync(join(tmpdir(), fixture.scope));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const target = stagedTarget(distribution(samples.distribution, samples.distributionSecond), root);
  const app = dirname(dirname(target.resources));
  const pkg = target.installers[0];
  const calls = [];
  let identity = fixture.mac.installer;
  let fail = samples.fail;
  const execute = /** @type {typeof import("../../../repository/src/execution/process.mjs").run} */ (/** @type {unknown} */ ((command, args) => {
    calls.push([command, ...args]);
    if (`${command}:${args.at(samples.at)}` === fail) throw new Error();
    return { stdout: command === "pkgutil" ? `Certificate Chain:\n 1. ${identity}\n` : samples.stdout };
  }));

  verifyMacAuthentication(target, fixture.mac, execute);
  assert.ok(calls.some(([command, ...args]) => command === "codesign" && args.includes(samples.includes) && args.at(samples.at) === app));
  assert.ok(calls.some(([command, ...args]) => command === "codesign" && args.some((arg) => arg.includes(fixture.mac.team)) && args.at(samples.at) === target.worker));
  for (const file of [app, pkg]) assert.ok(calls.some(([command, ...args]) => command === "xcrun" && args.includes(samples.includesValidate) && args.at(samples.at) === file));
  assert.ok(calls.some(([command, ...args]) => command === "spctl" && args.includes(samples.includesInstall) && args.at(samples.at) === pkg));

  identity = fixture.mac.application;
  assert.throws(() => verifyMacAuthentication(target, fixture.mac, execute));
  identity = fixture.mac.installer;
  for (const failure of [`codesign:${target.worker}`, `spctl:${pkg}`, `xcrun:${pkg}`]) {
    fail = failure;
    assert.throws(() => verifyMacAuthentication(target, fixture.mac, execute));
  }
});
