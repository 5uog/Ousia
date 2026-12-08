/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import messages from "../../../messages/src/catalog.cjs";
import { test, after } from "node:test";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { createRequire } from "node:module";
import { compileFunction } from "node:vm";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { requirePath } from "../../../repository/src/filesystem/paths.mjs";
import { MANIFEST_PATH } from "../../../repository/config/paths.mjs";
import { buildMetadata } from "../../../build/src/desktop/build-info.mjs";
import { distribution } from "../../../build/src/distribution/distribution.mjs";

const root = mkdtempSync(join(tmpdir(), "ousia-build-info-"));
after(() => rmSync(root, { recursive: true, force: true }));
const compiled = join(root, "compiled");
const compilerOptions = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true };
const load = createRequire(import.meta.url);

function emit(relative) {
  for (const entry of readdirSync(requirePath(relative), { withFileTypes: true })) {
    const path = `${relative}/${entry.name}`;
    if (entry.isDirectory()) emit(path);
    else if (/\.(?:ts|json)$/u.test(path)) {
      const output = join(compiled, path.replace(/\.ts$/u, ".js"));
      mkdirSync(dirname(output), { recursive: true });

      if (path.endsWith(".json")) copyFileSync(requirePath(path), output);
      else writeFileSync(output, ts.transpileModule(readFileSync(requirePath(path), "utf8"), { compilerOptions }).outputText);
    }
  }
}

for (const owner of ["config", "runtime"]) emit(`src/${owner}`);
copyFileSync(requirePath(MANIFEST_PATH), join(compiled, MANIFEST_PATH));

const { APP_FILES } = load(join(compiled, "src/config/app/paths.js"));
const { parseBuildMetadata, buildInfoRows } = load(join(compiled, "src/config/app/build-info.js"));
const { translate } = load(join(compiled, "src/config/shared/messages/catalog.js"));
const { WORKER } = load(join(compiled, "src/config/runtime/contract.js"));
const { CONTRACT_VERSION } = load(join(compiled, "src/config/ipc/channels.js"));
const { createRuntime } = load(join(compiled, "src/runtime/entry.js"));

const source = ts.transpileModule(readFileSync(requirePath("src/app/ipc/services/build-info.ts"), "utf8"), { compilerOptions }).outputText;
const entry = join(compiled, "src/app/ipc/services/build-info.js");
const entryRequire = createRequire(entry);

const fixtureVersion = "9.8.7-rc.6";
const observedAt = "2026-12-04T12:34:56.789Z";
const revision = "0123456789abcdef0123456789abcdef01234567";
const build = { gitCommit: revision, sourceDirty: false, compiledAt: observedAt };

const executable = join(root, "worker-fixture");
const bytes = Buffer.from("worker fixture");
const digest = createHash("sha256").update(bytes).digest("hex");
writeFileSync(executable, bytes);

function diagnostics(packaged, metadata, identity, versions) {
  const directory = mkdtempSync(join(root, "metadata-"));
  if (metadata !== undefined) writeFileSync(join(directory, APP_FILES.buildInfo), metadata);

  let copied = "";
  const app = {
    isPackaged: packaged,
    getVersion: () => fixtureVersion
  };

  function writeText(value) {
    copied = value;
  }

  const clipboard = { writeText };
  const runtimeProcess = {
    platform: "win32",
    arch: "x64",
    getSystemVersion: () => "10.0.26100",
    versions
  };

  const exports = {};
  const require = (name) => name === "electron" ? { app, clipboard } : entryRequire(name);
  compileFunction(source, ["exports", "require", "__dirname", "process"])(exports, require, directory, runtimeProcess);

  const service = /** @type {{ createBuildInfo: (identity: () => string) => { read: () => Promise<import("../../../../src/config/app/build-info.js").BuildInfo>, copy: (language: string) => Promise<boolean> } }} */ (exports).createBuildInfo(identity);
  return {
    ...service,
    clipboard: () => copied
  };
}

const versions = { electron: "44.9.1", node: "24.18.0", chrome: "150.0.0.0", v8: "15.0.0", sqlite: "3.51.0" };

for (const packaged of [false, true]) {
  test(messages.logText(packaged ? "test.build-info.packaged" : "test.build-info.development"), async () => {
    const runtime = createRuntime(executable);
    const service = diagnostics(packaged, JSON.stringify(build), runtime.identity, versions);
    const info = await service.read();

    assert.deepEqual(parseBuildMetadata(info), build);
    assert.equal(info.version, fixtureVersion);
    assert.equal(info.packaged, packaged);
    assert.equal(info.workerSha256, digest);
    assert.equal(info.workerProtocol, WORKER.protocolVersion);
    assert.equal(info.ipcVersion, String(CONTRACT_VERSION));
    assert.equal(info.electron, versions.electron);
    assert.equal(info.node, versions.node);
    assert.equal(info.chromium, versions.chrome);
    assert.equal(info.v8, versions.v8);
    assert.equal(info.sqlite, versions.sqlite);
    assert.equal(Object.hasOwn(info, "number"), false);
    assert.equal(Object.hasOwn(info, "model"), false);

    for (const language of ["ja", "en"]) {
      const rows = buildInfoRows(info, (message) => translate(language, message));
      assert.equal(rows.length, 15);
      assert.equal(rows.find(({ key }) => key === "sourceDirty")?.value, translate(language, { id: "ui.debug.no" }));

      assert.equal(await service.copy(language), true);
      assert.equal(service.clipboard(), rows.map(({ label, value }) => `${label}: ${value}`).join("\n"));
    }

    await runtime.close();
  });
}

for (const metadata of [undefined, "{", JSON.stringify({ gitCommit: "invalid", sourceDirty: true, compiledAt: "invalid", number: "123", model: "fixture" })]) {
  test(messages.logText(metadata === undefined ? "test.build-info.missing" : metadata === "{" ? "test.build-info.malformed" : "test.build-info.invalid"), async () => {
    const runtime = createRuntime(join(root, "absent-worker"));
    const service = diagnostics(false, metadata, runtime.identity, { node: versions.node, chrome: " " });
    const info = await service.read();

    assert.equal(info.gitCommit, null);
    assert.equal(info.sourceDirty, null);
    assert.equal(info.compiledAt, null);
    assert.equal(info.workerSha256, null);

    for (const language of ["ja", "en"]) {
      const rows = buildInfoRows(info, (message) => translate(language, message));
      assert.deepEqual(rows.map(({ key }) => key), ["version", "os", "architecture", "node", "workerProtocol", "ipcVersion", "packaged"]);
      assert.equal(rows.at(-1)?.value, translate(language, { id: "ui.debug.no" }));

      await service.copy(language);
      assert.equal(service.clipboard(), rows.map(({ label, value }) => `${label}: ${value}`).join("\n"));
      assert.ok(!service.clipboard().includes(translate(language, { id: "ui.debug.unavailable" })));
    }

    await runtime.close();
  });
}

test(messages.logText("test.build-info.ci-number"), () => {
  const prior = process.env.BUILD_NUMBER;
  try {
    process.env.BUILD_NUMBER = "123";
    const metadata = buildMetadata();

    assert.deepEqual(Object.keys(metadata).sort(), ["compiledAt", "gitCommit", "sourceDirty"]);
    assert.equal(new Date(metadata.compiledAt).toISOString(), metadata.compiledAt);

    assert.equal(Object.hasOwn(distribution("win32", "x64").configuration, "buildNumber"), false);
    assert.equal(parseBuildMetadata({ ...build, sourceDirty: true }).sourceDirty, true);
    assert.deepEqual(parseBuildMetadata({ gitCommit: null, sourceDirty: null, compiledAt: observedAt }), { gitCommit: null, sourceDirty: null, compiledAt: observedAt });
  } finally {
    if (prior === undefined) delete process.env.BUILD_NUMBER;
    else process.env.BUILD_NUMBER = prior;
  }
});

test(messages.logText("test.build-info.archive"), async () => {
  const parent = mkdtempSync(join(root, "parent-repository-"));
  const project = join(parent, "archive");
  const git = (args) => execFileSync("git", args, {
    cwd: parent,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  });

  git(["init", "--quiet"]);
  git(["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "-c", "commit.gpgsign=false", "commit", "--allow-empty", "--quiet", "-m", "fixture"]);

  const paths = ["tooling/build/src/desktop/build-info.mjs", "tooling/repository/config/paths.mjs", "tooling/repository/config/git.mjs"];
  for (const relative of paths) {
    const destination = join(project, relative);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(requirePath(relative), destination);
  }

  const { buildMetadata: archivedBuildMetadata } = await import(pathToFileURL(join(project, paths[0])).href);
  const metadata = archivedBuildMetadata();

  assert.equal(metadata.gitCommit, null);
  assert.equal(metadata.sourceDirty, null);
  assert.equal(new Date(metadata.compiledAt).toISOString(), metadata.compiledAt);
});
