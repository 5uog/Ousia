/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { BUILD_PATHS } from "../../build/config/paths.mjs";
import { RELEASE_NOTES_PATH } from "../../build/config/packaging.mjs";
import { ASSET_PATHS, DEPENDENCY_DIRECTORY, MANIFEST_PATH } from "../../repository/config/paths.mjs";
import { readJson } from "../../repository/src/manifest.mjs";
import { CAPTURE } from "../../render-measure/config/contract.mjs";
import { stageApplication } from "../../render-measure/src/staging.mjs";
import { observeStartup } from "../../render-measure/src/startup.mjs";
import { writeJson } from "../../render-measure/src/files.mjs";

function fixtureFile(root, path, contents) {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, contents);
}

test("staging preserves document bytes and keeps package entry inside its application", () => {
  const root = mkdtempSync(join(tmpdir(), "ousia-startup-test-"));
  const source = join(root, "source # with spaces");
  const execution = join(root, "local execution");
  const results = join(root, "results");
  const files = readJson(BUILD_PATHS.desktopFiles);
  try {
    writeJson(source, MANIFEST_PATH, { version: "0.0.1", main: BUILD_PATHS.mainOutput });
    fixtureFile(source, BUILD_PATHS.desktopFiles, JSON.stringify(files));
    for (const file of [files.main, files.preload, files.splashPreload, files.buildInfo, files.html, files.splash, files.brand]) fixtureFile(source, join(BUILD_PATHS.appOutput, file), file);
    for (const directory of [BUILD_PATHS.workerOutput, ASSET_PATHS.applicationIcons, CAPTURE.fixtures, DEPENDENCY_DIRECTORY]) mkdirSync(join(source, directory), { recursive: true });
    fixtureFile(source, RELEASE_NOTES_PATH, "fixture");
    fixtureFile(source, CAPTURE.entry, "export {};\n");

    const { application, verified } = stageApplication(source, execution, results);
    const manifest = JSON.parse(readFileSync(join(application, MANIFEST_PATH), "utf8"));
    assert.equal(manifest.main, CAPTURE.stagedEntry);
    assert.equal(readFileSync(join(application, manifest.main), "utf8"), `import ${JSON.stringify(pathToFileURL(join(source, CAPTURE.entry)).href)};\n`);
    assert.equal(readFileSync(join(application, BUILD_PATHS.appOutput, files.splash), "utf8"), files.splash);
    assert.ok(verified.some(({ url }) => url === pathToFileURL(join(application, BUILD_PATHS.appOutput, files.splash)).href));
    assert.equal(verified.length, 7);
    rmSync(execution, { recursive: true, force: true });
    assert.ok(readFileSync(join(source, MANIFEST_PATH)).length > 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("startup failure is persisted before termination and observers are released", () => {
  const results = mkdtempSync(join(tmpdir(), "ousia-startup-events-"));
  const app = Object.assign(new EventEmitter(), {
    getAppPath: () => results,
    getPath: (name) => join(results, name)
  });
  const contents = Object.assign(new EventEmitter(), {
    id: 1,
    isDestroyed: () => false,
    getURL: () => "file:///splash.html"
  });
  try {
    writeJson(results, CAPTURE.startupDiagnostics, { state: "staged" });
    const finish = observeStartup(/** @type {Electron.App} */ (/** @type {unknown} */ (app)), results);
    app.emit("web-contents-created", {}, contents);
    contents.emit("did-fail-load", {}, -2, "ERR_FAILED", "file:///splash.html", true);
    const started = JSON.parse(readFileSync(join(results, CAPTURE.startupDiagnostics), "utf8"));
    assert.equal(started.events[0].detail.code, -2);
    finish("failed");
    assert.equal(app.listenerCount("web-contents-created"), 0);
    assert.equal(contents.listenerCount("did-fail-load"), 0);
    assert.equal(JSON.parse(readFileSync(join(results, CAPTURE.startupDiagnostics), "utf8")).state, "failed");
  } finally {
    rmSync(results, { recursive: true, force: true });
  }
});
