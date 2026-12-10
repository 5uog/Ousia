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

const windowsEnvironment = { OUSIA_NATIVE_RELEASE: "true", ...fixture.windowsPolicyEnvironment, OUSIA_WINDOWS_SIGNER_SHA1: fixture.windows.thumbprint.toLowerCase() };
const macEnvironment = { OUSIA_NATIVE_RELEASE: "true", ...fixture.macPolicyEnvironment, APPLE_ID: "test@example.invalid", APPLE_APP_SPECIFIC_PASSWORD: "test-only" };

test(messages.logText("test.distribution.native-signing-policy"), () => {
  for (const platform of ["win32", "darwin", "linux"]) {
    const target = distribution(/** @type {NodeJS.Platform} */ (platform), "x64");
    assert.equal(nativeSigningPolicy(platform, {}), null);
    assert.deepEqual(nativeSigningConfiguration(target, null, {}), target.configuration);
  }

  const freeEnvironment = { OUSIA_NATIVE_RELEASE: "true", OUSIA_WINDOWS_SIGNING_MODE: "", OUSIA_MAC_SIGNING_MODE: "" };
  const supplied = { ...freeEnvironment, CSC_LINK: "", CSC_INSTALLER_LINK: " ", WIN_CSC_LINK: "", CSC_IDENTITY_AUTO_DISCOVERY: "false", CSC_KEY_PASSWORD: "" };
  const sanitized = nativeSigningEnvironment(supplied);
  assert.deepEqual(sanitized, { ...freeEnvironment, CSC_IDENTITY_AUTO_DISCOVERY: "false", CSC_KEY_PASSWORD: "" });
  assert.equal(supplied.CSC_LINK, "");
  assert.equal(supplied.CSC_INSTALLER_LINK, " ");
  assert.equal(supplied.WIN_CSC_LINK, "");
  assert.deepEqual(nativeSigningEnvironment(freeEnvironment), freeEnvironment);
  const credentials = { CSC_LINK: "application-certificate", CSC_INSTALLER_LINK: "installer-certificate", WIN_CSC_LINK: "windows-certificate", CSC_KEY_PASSWORD: "test-only" };
  assert.deepEqual(nativeSigningEnvironment(credentials), credentials);

  for (const platform of ["win32", "darwin"]) {
    const target = distribution(/** @type {NodeJS.Platform} */ (platform), "x64");
    const policy = nativeSigningPolicy(platform, freeEnvironment);
    assert.deepEqual(policy, fixture.unsigned);
    assert.deepEqual(nativeSigningPolicy(platform, { OUSIA_NATIVE_RELEASE: "true" }), fixture.unsigned);
    assert.deepEqual(verifyNativeAuthentication(target, policy), fixture.unsigned);
    const configuration = nativeSigningConfiguration(target, policy, freeEnvironment);
    assert.equal(Object.hasOwn(configuration, "forceCodeSigning"), false);
    assert.deepEqual(configuration.fileOptions, target.configuration.fileOptions);
    assert.deepEqual(configuration.nsis, target.configuration.nsis);
    assert.deepEqual(configuration.msi, target.configuration.msi);
    assert.deepEqual(configuration.pkg, target.configuration.pkg);
    if (platform === "win32") {
      assert.ok("sign" in configuration.win);
      assert.equal(configuration.win.sign, false);
    } else {
      assert.ok("sign" in configuration.mac && "notarize" in configuration.mac);
      assert.equal(configuration.mac.sign.identity, "-");
      assert.equal(configuration.mac.notarize, false);
    }
  }

  assert.throws(() => nativeSigningPolicy("win32", { ...freeEnvironment, OUSIA_WINDOWS_SIGNING_MODE: "developer-id" }));
  assert.throws(() => nativeSigningPolicy("darwin", { ...freeEnvironment, OUSIA_MAC_SIGNING_MODE: "authenticode" }));
  assert.throws(() => nativeSigningPolicy("win32", { ...freeEnvironment, OUSIA_WINDOWS_SIGNING_MODE: "authenticode" }));
  assert.throws(() => nativeSigningPolicy("darwin", { ...freeEnvironment, OUSIA_MAC_SIGNING_MODE: "developer-id" }));
  assert.deepEqual(nativeSigningPolicy("win32", { ...windowsEnvironment, OUSIA_WINDOWS_SIGNING_MODE: "none" }), fixture.unsigned);
  assert.deepEqual(nativeSigningPolicy("darwin", { ...macEnvironment, OUSIA_MAC_SIGNING_MODE: "none" }), fixture.unsigned);
  assert.throws(() => nativeSigningPolicy("win32", { ...windowsEnvironment, OUSIA_WINDOWS_SIGNER_SHA1: "invalid" }));
  const windows = nativeSigningPolicy("win32", windowsEnvironment);
  assert.deepEqual(windows, fixture.windows);
  assert.throws(() => nativeSigningConfiguration(distribution("linux", "x64"), windows, windowsEnvironment));
  const winTarget = distribution("win32", "x64");
  const win = nativeSigningConfiguration(winTarget, windows, windowsEnvironment);
  assert.ok("forceCodeSigning" in win && "sign" in win.win && "signExts" in win.win);
  assert.equal(win.forceCodeSigning, true);
  assert.deepEqual(win.win.sign, {
    type: "signtool",
    signingHashAlgorithms: ["sha256"],
    certificateSha1: fixture.windows.thumbprint
  });
  assert.deepEqual(win.win.signExts, [".exe", ".dll", ".node"]);
  assert.deepEqual(win.nsis, winTarget.configuration.nsis);
  assert.deepEqual(win.msi, winTarget.configuration.msi);
  assert.deepEqual(win.fileOptions, winTarget.configuration.fileOptions);
  const fileCertificate = nativeSigningConfiguration(winTarget, windows, { ...windowsEnvironment, WIN_CSC_LINK: "test-certificate" });
  assert.ok("sign" in fileCertificate.win);
  assert.ok(fileCertificate.win.sign && typeof fileCertificate.win.sign === "object");
  assert.equal(Object.hasOwn(fileCertificate.win.sign, "certificateSha1"), false);

  assert.throws(() => nativeSigningPolicy("darwin", { ...macEnvironment, APPLE_APP_SPECIFIC_PASSWORD: "" }));
  assert.throws(() => nativeSigningPolicy("darwin", { ...macEnvironment, OUSIA_MAC_INSTALLER_IDENTITY: fixture.mac.application }));
  assert.throws(() => nativeSigningPolicy("darwin", { ...macEnvironment, APPLE_TEAM_ID: "ZZ12CD34EF" }));
  const mac = nativeSigningPolicy("darwin", macEnvironment);
  assert.deepEqual(mac, fixture.mac);
  const macTarget = distribution("darwin", "arm64");
  const config = nativeSigningConfiguration(macTarget, mac, macEnvironment);
  assert.ok("forceCodeSigning" in config && "identity" in config.pkg && "sign" in config.mac && "notarize" in config.mac);
  assert.equal(config.forceCodeSigning, true);
  assert.equal(config.mac.sign.identity, fixture.mac.application.replace(/^Developer ID Application: /u, ""));
  assert.equal(config.mac.sign.hardenedRuntime, true);
  assert.equal(config.mac.notarize, true);
  assert.equal(config.pkg.identity, fixture.mac.installer.replace(/^Developer ID Installer: /u, ""));
  assert.equal(config.pkg.license, macTarget.configuration.pkg.license);
  assert.deepEqual(config.pkg.productbuild, macTarget.configuration.pkg.productbuild);
  assert.equal(config.pkgDistributionCreated, macTarget.configuration.pkgDistributionCreated);
  assert.deepEqual(config.fileOptions, macTarget.configuration.fileOptions);

  const linux = nativeSigningPolicy("linux", { OUSIA_NATIVE_RELEASE: "true" });
  assert.deepEqual(linux, fixture.linux);
  assert.doesNotThrow(() => requireNativeAuthentication("linux", linux));
  assert.throws(() => requireNativeAuthentication("linux", null));
  assert.throws(() => requireNativeAuthentication("linux", fixture.unsigned));
  assert.throws(() => requireNativeAuthentication("win32", linux));
  assert.throws(() => requireNativeAuthentication("darwin", { ...mac, installer: mac.application }));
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
  const root = mkdtempSync(join(tmpdir(), fixture.scope));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const target = stagedTarget(distribution("win32", "x64"), root);
  const library = join(target.directory, fixture.nativeLibrary);
  const nested = join(target.resources, fixture.nestedModule);
  const ignored = join(target.resources, fixture.ignoredFile);
  for (const file of [library, nested, ignored]) writeFileSync(file, basename(file));

  const expected = [target.executable, target.worker, ...target.installers, library, nested];
  let invalid = (record) => record;
  const execute = /** @type {typeof import("../../../repository/src/execution/process.mjs").run} */ (/** @type {unknown} */ ((command, args, options) => {
    assert.equal(command, "powershell.exe");
    const paths = JSON.parse(options.input);
    assert.deepEqual(new Set(paths), new Set(expected));
    const records = paths.map((path) => invalid({ path, status: "Valid", type: "Authenticode", thumbprint: fixture.windows.thumbprint, timestamp: true }));
    return { stdout: JSON.stringify(records) };
  }));

  verifyWindowsAuthentication(target, fixture.windows, execute);
  for (const changes of [
    { status: "HashMismatch" },
    { type: "Catalog" },
    { timestamp: false },
    { thumbprint: fixture.wrongThumbprint }
  ]) {
    invalid = (record) => record.path === target.worker ? { ...record, ...changes } : record;
    assert.throws(() => verifyWindowsAuthentication(target, fixture.windows, execute));
  }
  invalid = (record) => record.path === library ? { ...record, status: "NotSigned" } : record;
  assert.throws(() => verifyWindowsAuthentication(target, fixture.windows, execute));
  invalid = (record) => record.path === target.installers[1] ? { ...record, path: target.installers[0] } : record;
  assert.throws(() => verifyWindowsAuthentication(target, fixture.windows, execute));
});

test(messages.logText("test.distribution.developer-id"), (t) => {
  const root = mkdtempSync(join(tmpdir(), fixture.scope));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const target = stagedTarget(distribution("darwin", "x64"), root);
  const app = dirname(dirname(target.resources));
  const pkg = target.installers[0];
  const calls = [];
  let identity = fixture.mac.installer;
  let fail = "";
  const execute = /** @type {typeof import("../../../repository/src/execution/process.mjs").run} */ (/** @type {unknown} */ ((command, args) => {
    calls.push([command, ...args]);
    if (`${command}:${args.at(-1)}` === fail) throw new Error();
    return { stdout: command === "pkgutil" ? `Certificate Chain:\n 1. ${identity}\n` : "" };
  }));

  verifyMacAuthentication(target, fixture.mac, execute);
  assert.ok(calls.some(([command, ...args]) => command === "codesign" && args.includes("--deep") && args.at(-1) === app));
  assert.ok(calls.some(([command, ...args]) => command === "codesign" && args.some((arg) => arg.includes(fixture.mac.team)) && args.at(-1) === target.worker));
  for (const file of [app, pkg]) assert.ok(calls.some(([command, ...args]) => command === "xcrun" && args.includes("validate") && args.at(-1) === file));
  assert.ok(calls.some(([command, ...args]) => command === "spctl" && args.includes("install") && args.at(-1) === pkg));

  identity = fixture.mac.application;
  assert.throws(() => verifyMacAuthentication(target, fixture.mac, execute));
  identity = fixture.mac.installer;
  for (const failure of [`codesign:${target.worker}`, `spctl:${pkg}`, `xcrun:${pkg}`]) {
    fail = failure;
    assert.throws(() => verifyMacAuthentication(target, fixture.mac, execute));
  }
});
