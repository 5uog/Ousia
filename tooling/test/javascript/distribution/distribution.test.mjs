/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import messages from "../../../messages/src/catalog.cjs";
import { test } from "node:test";
import { join } from "node:path";
import { distribution } from "../../../build/src/distribution/distribution.mjs";
import { dependencyExecutables, hasActiveApplication, hasActivePosixApplication } from "../../../build/src/processes/selection.mjs";
import { readJson } from "../../../repository/src/metadata/manifest.mjs";
import { PRODUCT_NAME, PRODUCT_VERSION_PATTERN } from "../../../repository/config/manifest.mjs";
import { MANIFEST_PATH } from "../../../repository/config/paths.mjs";

const { version } = readJson(MANIFEST_PATH);

test(messages.logText("test.distribution.windows"), () => {
  const target = distribution("win32", "x64");
  assert.deepEqual(target.args, ["--win", "--x64", "--publish", "never"]);
  assert.deepEqual(target.installers, [join("dist", `${PRODUCT_NAME}-${version}-Windows-x64.exe`), join("dist", `${PRODUCT_NAME}-${version}-Windows-x64.msi`)]);
  assert.equal(target.configuration.win.artifactName, `${PRODUCT_NAME}-\${version}-Windows-x64.\${ext}`);
  assert.equal(target.resources, join("dist", "win-unpacked", "resources"));
  assert.equal(target.rustTarget, "x86_64-pc-windows-msvc");

  const notes = `docs/releases/v${version}.md`;
  assert.ok(target.configuration.fileOptions.files.includes(notes));
  assert.ok(!target.configuration.fileOptions.files.includes("CHANGELOG.md"));
});

test(messages.logText("test.distribution.macos"), () => {
  for (const [arch, rustTarget, directory] of [
    ["x64", "x86_64-apple-darwin", "mac"],
    ["arm64", "aarch64-apple-darwin", "mac-arm64"]
  ]) {
    const target = distribution("darwin", /** @type {NodeJS.Architecture} */ (arch));
    assert.deepEqual(target.args, ["--mac", `--${arch}`, "--publish", "never"]);
    assert.deepEqual(target.installers, [join("dist", `${PRODUCT_NAME}-${version}-macOS-${arch}.pkg`)]);
    assert.deepEqual(target.configuration.mac.target, [
      {
        target: "pkg",
        arch: [arch]
      }
    ]);
    assert.equal(target.configuration.mac.artifactName, `${PRODUCT_NAME}-\${version}-macOS-${arch}.\${ext}`);
    assert.equal(target.resources, join("dist", directory, `${PRODUCT_NAME}.app`, "Contents", "Resources"));
    assert.equal(target.rustTarget, rustTarget);
  }
});

test(messages.logText("test.distribution.linux"), () => {
  for (const [arch, rustTarget, directory] of [
    ["x64", "x86_64-unknown-linux-gnu", "linux-unpacked"],
    ["arm64", "aarch64-unknown-linux-gnu", "linux-arm64-unpacked"]
  ]) {
    const target = distribution("linux", /** @type {NodeJS.Architecture} */ (arch));
    assert.deepEqual(target.installers, [join("dist", `${PRODUCT_NAME}-${version}-Linux-${arch}.AppImage`)]);
    assert.deepEqual(target.configuration.linux.target, [
      {
        target: "AppImage",
        arch: [arch]
      }
    ]);
    assert.equal(target.configuration.linux.artifactName, `${PRODUCT_NAME}-\${version}-Linux-${arch}.\${ext}`);
    assert.equal(target.resources, join("dist", directory, "resources"));
    assert.equal(target.rustTarget, rustTarget);
  }
});

test(messages.logText("test.distribution.unsupported"), () => {
  assert.throws(() => distribution("win32", "arm64"));
  assert.throws(() => distribution("freebsd", "x64"));
});

test(messages.logText("test.distribution.process-inventory"), () => {
  const windows = "C:\\Project\\node_modules\\electron\\dist\\electron.exe";
  assert.equal(hasActiveApplication([
    { Name: "electron.exe", ExecutablePath: windows.toUpperCase() }
  ], PRODUCT_NAME, [windows]), true);
  assert.equal(hasActiveApplication([
    { Name: "electron.exe", ExecutablePath: "C:\\Elsewhere\\electron.exe" }
  ], PRODUCT_NAME, [windows]), false);

  const mac = "/Project/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron";
  assert.equal(hasActivePosixApplication([mac], [mac], "darwin"), true);
  assert.equal(hasActivePosixApplication([`/Applications/${PRODUCT_NAME}.app/Contents/MacOS/${PRODUCT_NAME}`], [mac], "darwin"), true);
  assert.equal(hasActivePosixApplication(["/Elsewhere/Electron"], [mac], "darwin"), false);
  assert.equal(hasActivePosixApplication(["/project/electron"], ["/project/electron"], "linux"), true);
  assert.equal(hasActivePosixApplication(["/elsewhere/electron"], ["/project/electron"], "linux"), false);
});

test(messages.logText("test.distribution.dependency-tree"), () => {
  const root = "C:\\Project\\node_modules";
  const executable = `${root}\\@esbuild\\win32-x64\\esbuild.exe`;
  assert.deepEqual(dependencyExecutables([executable, executable, "C:\\Elsewhere\\node_modules\\esbuild.exe", "C:\\Project\\node_modules-other\\esbuild.exe", "D:\\Project\\node_modules\\esbuild.exe"], [root], "win32"), [executable]);
  assert.deepEqual(dependencyExecutables([executable.toUpperCase()], [root], "win32"), [executable.toUpperCase()]);

  for (const platform of ["darwin", "linux"]) {
    const native = "/real/project/node_modules/@esbuild/native/bin/esbuild";
    assert.deepEqual(dependencyExecutables([native, "/project/node_modules-other/bin/esbuild", "/elsewhere/node_modules/bin/esbuild"], ["/project/node_modules", "/real/project/node_modules"], platform), [native]);
  }

  assert.deepEqual(dependencyExecutables([], [root], "win32"), []);
});

test(messages.logText("test.distribution.version-policy"), () => {
  for (const candidate of ["0.1.1", "0.1.1-rc.4", "0.1.1-rc.4.1", "0.1.1-rc.5", "0.1.1-rc.5.1"]) assert.match(candidate, PRODUCT_VERSION_PATTERN);

  for (const candidate of ["0.1.1-rc.0", "0.1.1-rc.04", "0.1.1-rc.4.0", "0.1.1-rc.4.01", "0.1.1-rc.4.1.1", "00.1.1", "0.1.1-rc.4+patch.1"]) assert.doesNotMatch(candidate, PRODUCT_VERSION_PATTERN);
});
