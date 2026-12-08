/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { FIXTURE_CONTEXT_ENV, FIXTURE_CONTEXT_FILE } from "../fixtures/quality/context.fixture.mjs";
import { MANIFEST_PATH, PROJECT_ROOT } from "../../../repository/config/paths.mjs";
import { QUALITY_LOG_PATH, QUALITY_REPORT } from "../../../quality/config/paths.mjs";
import { STAGES, STAGE_NUMBER_WIDTH } from "../../../repository/config/stage.mjs";
import { GATES } from "../../../quality/config/gates.mjs";
import { COMMANDS_PATH, DEPENDENCY_CHECK, DISPATCHER, GATE_RUNNER } from "../../../repository/config/commands.mjs";
import languageConfig from "../../../messages/config/language.cjs";
import messages from "../../../messages/src/catalog.cjs";

const require = createRequire(import.meta.url);
const contextSource = require.resolve("../fixtures/quality/context.fixture.mjs");

function copyFixture(directory, target, source) {
  const destination = join(directory, target);
  mkdirSync(dirname(destination), { recursive: true });
  cpSync(source, destination);
  cpSync(contextSource, join(dirname(destination), "context.fixture.mjs"));
}

const runner = GATE_RUNNER;
const dependencyCheck = DEPENDENCY_CHECK;

const outputMarker = "quality-fixture-stdout";
const errorMarker = "quality-fixture-stderr";

const failedStep = "lint:js";
const formatSteps = GATES.format;
const calculationTest = GATES["test:calculation"][0].target;
const fixtureSteps = GATES.ci.filter(({ name }) => ["format:line-endings:check", failedStep, "test:calculation", "security:audit"].includes(name));

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), "ousia-quality-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  for (const path of ["tooling/repository/config", "tooling/repository/src", "tooling/quality/config", "tooling/quality/src/runner.mjs", runner, DISPATCHER, "tooling/messages", "tooling/build/config/paths.mjs", "tooling/build/config/data/renderer.json", "src/config/app/data", "src/config/storage/data/paths.json", "src/config/runtime/data/layout.json", "package.json"]) {
    const destination = join(directory, path);
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(join(PROJECT_ROOT, path), destination, { recursive: true });
  }

  function write(path, content) {
    const file = join(directory, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }

  for (const { target } of [...fixtureSteps, ...formatSteps]) {
    if (target) {
      if (target.endsWith(".mjs") || target.endsWith(".tsx") || target.endsWith(".toml") || target.endsWith(".json")) write(target, "");
      else mkdirSync(join(directory, target), { recursive: true });
    }
  }

  const manifest = JSON.parse(readFileSync(join(PROJECT_ROOT, "package.json"), "utf8"));
  write("node_modules/eslint/package.json", JSON.stringify({ version: manifest.devDependencies.eslint, bin: "fixture.mjs" }));
  copyFixture(directory, "node_modules/eslint/fixture.mjs", require.resolve("../fixtures/quality/eslint.fixture.mjs"));
  copyFixture(directory, "fixture.mjs", require.resolve("../fixtures/quality/command.fixture.mjs"));
  copyFixture(directory, dependencyCheck, require.resolve("../fixtures/quality/dependency-check.fixture.mjs"));

  const commands = {};
  const gates = { ci: fixtureSteps, format: formatSteps, "deps:check": GATES["deps:check"] };

  for (const step of [...fixtureSteps, ...formatSteps]) {
    commands[step.name] = [
      ["node", "fixture.mjs", step.name]
    ];
    gates[step.name] = [step];
  }

  copyFixture(directory, "tooling/quality/config/gates.mjs", require.resolve("../fixtures/quality/gates.fixture.mjs"));

  commands[failedStep] = [
    ["cli", "eslint"]
  ];

  commands["format:line-endings:check"] = [
    ["node", dependencyCheck],
    ["script", "fixture-alias"]
  ];
  commands["fixture-alias"] = [
    ["node", "fixture.mjs", "nested"]
  ];

  commands["security:audit"] = [
    ["npm", "audit"]
  ];
  commands["deps:check"] = [
    ["node", dependencyCheck]
  ];

  write(COMMANDS_PATH, JSON.stringify(commands));

  const context = { outputMarker, errorMarker, payloadBytes: 2 * 1024 * 1024, eslintFailure: 7, dependencyFailure: 9, gates, stage: null };
  const updateContext = (changes = {}) => {
    Object.assign(context, changes);
    write(FIXTURE_CONTEXT_FILE, JSON.stringify(context));
  };
  updateContext();
  const environment = { ...process.env, npm_execpath: join(directory, "fixture.mjs"), [languageConfig.LANGUAGE_ENVIRONMENT]: "en", [FIXTURE_CONTEXT_ENV]: join(directory, FIXTURE_CONTEXT_FILE) };

  function run(args, entry = runner) {
    const result = spawnSync(process.execPath, [entry, ...args], { cwd: directory, env: environment, encoding: "utf8", maxBuffer: context.payloadBytes * 2 });

    assert.ifError(result.error);

    const root = join(directory, QUALITY_LOG_PATH);
    const entries = readdirSync(root).sort();
    const latest = join(root, entries.at(-1));

    return { result, latest };
  }

  return { directory, write, commands, run, updateContext };
}

test(messages.logText("test.quality-gate.streams"), (t) => {
  const { run, directory, commands, write, updateContext } = fixture(t);

  const { result, latest } = run(["ci"]);
  assert.equal(result.status, 1);

  const report = JSON.parse(readFileSync(join(latest, QUALITY_REPORT.summary), "utf8"));
  assert.equal(report.complete, true);
  assert.equal(GATES.ci, GATES.check);
  assert.equal(report.total, fixtureSteps.length);
  assert.equal(report.passed, report.total - 1);
  assert.equal(report.failed, 1);
  assert.deepEqual(report.results.map(({ name }) => name), fixtureSteps.map(({ name }) => name));

  const failed = report.results.find(({ name }) => name === failedStep);
  assert.equal(failed.exitCode, 7);

  const log = readFileSync(failed.log, "utf8");
  assert.ok(log.includes(outputMarker) && log.includes(errorMarker));
  assert.ok(log.length > 2 * 1024 * 1024);
  assert.ok(result.stderr.includes(log));
  assert.ok(!result.stdout.includes(errorMarker));

  const nested = readFileSync(join(latest, "format-line-endings-check.log"), "utf8");
  assert.ok(nested.includes("nested") && !nested.includes(dependencyCheck));
  assert.ok(readFileSync(join(latest, "security-audit.log"), "utf8").includes("audit"));

  commands[failedStep] = [
    ["node", "fixture.mjs"]
  ];
  write(COMMANDS_PATH, JSON.stringify(commands));
  const success = run(["ci"]).result;
  assert.equal(success.status, 0);
  assert.equal(success.stderr, "");
  assert.ok(!success.stdout.includes(outputMarker));

  rmSync(join(directory, calculationTest));
  const missing = run(["test:calculation"]);
  assert.equal(missing.result.status, 1);
  assert.ok(readFileSync(join(missing.latest, "test-calculation.log"), "utf8").includes(calculationTest));
  assert.ok(missing.result.stderr.includes(calculationTest));

  copyFixture(directory, "tooling/repository/config/stage.mjs", require.resolve("../fixtures/quality/stage.fixture.mjs"));
  updateContext({
    stage: { STAGES, STAGE_NUMBER_WIDTH, CURRENT_STAGE: STAGES.jobs - 1 }
  });
  const deferred = run(["test:calculation"]);
  const deferredReport = JSON.parse(readFileSync(join(deferred.latest, QUALITY_REPORT.summary), "utf8"));

  assert.equal(deferred.result.status, 0);
  assert.equal(deferredReport.deferred, 1);
  assert.equal(deferredReport.passed, 0);
});

test(messages.logText("test.quality-gate.diagnostics"), (t) => {
  const { run, write, commands } = fixture(t);

  const direct = run([failedStep]);
  assert.equal(direct.result.status, 7);
  assert.ok(direct.result.stderr.includes(outputMarker));
  assert.ok(direct.result.stderr.includes(errorMarker));
  const directLog = readFileSync(join(direct.latest, "lint-js.log"), "utf8");
  assert.ok(direct.result.stderr.includes(directLog));

  const missing = run(["deps:check"]);
  assert.equal(missing.result.status, 9);
  assert.ok(missing.result.stderr.includes(errorMarker));

  const invalid = run(["ci", "--lang", "invalid"]);
  assert.equal(invalid.result.status, 1);
  assert.match(invalid.result.stderr, /invalid/u);
  assert.match(readFileSync(join(invalid.latest, QUALITY_REPORT.initializationLog), "utf8"), /invalid/u);

  commands["fixture-nested-gate"] = [
    ["node", runner, failedStep]
  ];
  write(COMMANDS_PATH, JSON.stringify(commands));
  const nested = run(["fixture-nested-gate"], DISPATCHER);
  assert.equal(nested.result.status, 7);
  assert.ok(nested.result.stderr.includes(outputMarker));
  assert.ok(nested.result.stderr.includes(errorMarker));
  assert.equal(nested.result.stderr.split(errorMarker).length, 2);

  write(COMMANDS_PATH, "{");
  const broken = run(["ci"]);
  assert.equal(broken.result.status, 1);
  assert.match(broken.result.stderr, /SyntaxError/u);
  assert.match(readFileSync(join(broken.latest, QUALITY_REPORT.initializationLog), "utf8"), /SyntaxError/u);
});

test(messages.logText("test.quality-gate.format"), (t) => {
  const { run, write, commands, updateContext } = fixture(t);
  const names = ["deps:check", "format:line-endings", "format:prettier", "format:json", "format:js", "format:css", "format:rust"];

  assert.deepEqual(formatSteps.map(({ name }) => name), names);

  updateContext({ dependencyFailure: 0 });
  const success = run(["format"]);
  const report = JSON.parse(readFileSync(join(success.latest, QUALITY_REPORT.summary), "utf8"));

  assert.equal(success.result.status, 0);
  assert.equal(report.complete, true);
  assert.equal(report.passed, names.length);
  assert.deepEqual(report.results.map(({ name }) => name), names);
  assert.deepEqual(report.remaining, []);

  for (const name of names) assert.ok(success.result.stdout.includes(` ${name}\n> `));
  for (const name of names.slice(1)) assert.ok(success.result.stdout.includes(`${outputMarker} ${name}`));

  for (const entry of report.results.slice(1)) assert.ok(readFileSync(entry.log, "utf8").includes(outputMarker));

  commands["format:json"] = [
    ["cli", "eslint"]
  ];
  write(COMMANDS_PATH, JSON.stringify(commands));

  const failure = run(["format"]);
  const incomplete = JSON.parse(readFileSync(join(failure.latest, QUALITY_REPORT.summary), "utf8"));

  assert.equal(failure.result.status, 1);
  assert.equal(incomplete.complete, false);
  assert.equal(incomplete.failed, 1);
  assert.deepEqual(incomplete.remaining, names.slice(4));
  assert.equal(incomplete.results.at(-1).exitCode, 7);
  assert.ok(readFileSync(incomplete.results.at(-1).log, "utf8").includes(errorMarker));
  assert.ok(!failure.result.stdout.includes(`${outputMarker}x`));
  assert.ok(failure.result.stderr.includes(errorMarker));
  assert.ok(failure.result.stderr.includes(`${outputMarker}x`));
});

function dependencyInstallationFixture(t) {
  const directory = mkdtempSync(join(tmpdir(), "ousia-dependency-installation-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const installer = "tooling/build/scripts/install-dependencies.mjs";
  const availability = "tooling/build/src/availability.mjs";
  const npm = "npm-fixture.mjs";
  const calls = "calls.jsonl";

  for (const path of ["tooling/repository/config", "tooling/repository/src", "tooling/messages", "src/config/app/data/terminal.json", installer, MANIFEST_PATH]) {
    const destination = join(directory, path);
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(join(PROJECT_ROOT, path), destination, { recursive: true });
  }

  const manifest = JSON.parse(readFileSync(join(directory, MANIFEST_PATH), "utf8"));
  const npmVersion = manifest.engines.npm;
  const npmFailure = 7;
  const guardCall = ["requireDependencyIdle"];

  function write(path, content) {
    const destination = join(directory, path);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, content);
  }

  copyFixture(directory, availability, require.resolve("../fixtures/quality/availability.fixture.mjs"));
  copyFixture(directory, npm, require.resolve("../fixtures/quality/npm.fixture.mjs"));

  function run({ language = "en", requiredNode = process.versions.node, detectedNpm = npmVersion, versionFails = false, installFails = false, missingNpm = false, missingManifest = false } = {}) {
    write(MANIFEST_PATH, JSON.stringify({
      ...manifest,
      engines: { ...manifest.engines, node: requiredNode }
    }));
    if (missingManifest) rmSync(join(directory, MANIFEST_PATH));

    write(FIXTURE_CONTEXT_FILE, JSON.stringify({
      calls,
      guardCall,
      npmFailure,
      scenario: { npmVersion: detectedNpm, versionFails, installFails }
    }));
    write(calls, "");

    const env = { ...process.env, npm_execpath: join(directory, npm), [languageConfig.LANGUAGE_ENVIRONMENT]: language, [FIXTURE_CONTEXT_ENV]: join(directory, FIXTURE_CONTEXT_FILE) };
    if (missingNpm) delete env.npm_execpath;

    const result = spawnSync(process.execPath, [installer], { cwd: directory, env, encoding: "utf8" });
    assert.ifError(result.error);

    const invocations = readFileSync(join(directory, calls), "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
    return { result, invocations };
  }

  return { run, npmVersion, npmFailure, guardCall };
}

test(messages.logText("test.quality-gate.toolchains"), (t) => {
  const { run, npmVersion } = dependencyInstallationFixture(t);
  const mismatch = "0.0.0";

  for (const language of languageConfig.LANGUAGES) {
    const catalog = messages.forLanguage(language);
    const nodeMismatch = run({ language, requiredNode: mismatch });
    assert.equal(nodeMismatch.result.status, 1);
    assert.deepEqual(nodeMismatch.invocations, []);
    assert.equal(nodeMismatch.result.stderr.trim(), catalog.errorText("tooling.dependencies.preflight_failed", catalog.errorText("tooling.dependencies.node_version_mismatch", mismatch, process.versions.node)));

    const npmMismatch = run({ language, detectedNpm: mismatch });
    assert.equal(npmMismatch.result.status, 1);
    assert.deepEqual(npmMismatch.invocations, [
      ["--version"]
    ]);
    assert.equal(npmMismatch.result.stderr.trim(), catalog.errorText("tooling.dependencies.preflight_failed", catalog.errorText("tooling.dependencies.npm_version_mismatch", npmVersion, mismatch)));
  }
});

test(messages.logText("test.quality-gate.dependency-failure"), (t) => {
  const { run, npmFailure, guardCall } = dependencyInstallationFixture(t);

  for (const language of languageConfig.LANGUAGES) {
    const catalog = messages.forLanguage(language);
    const npmError = catalog.errorText("tooling.command", process.execPath, npmFailure);
    const versionFailure = run({ language, versionFails: true });
    assert.equal(versionFailure.result.status, 1);
    assert.deepEqual(versionFailure.invocations, [
      ["--version"]
    ]);
    assert.equal(versionFailure.result.stderr.trim(), catalog.errorText("tooling.dependencies.preflight_failed", catalog.errorText("tooling.dependencies.npm_version_failed", npmError)));

    const missing = run({ language, missingNpm: true });
    assert.equal(missing.result.status, 1);
    assert.deepEqual(missing.invocations, []);
    assert.equal(missing.result.stderr.trim(), catalog.errorText("tooling.dependencies.preflight_failed", catalog.errorText("tooling.dependencies.npm_version_failed", catalog.errorText("tooling.requirement", "npm_execpath"))));

    const broken = run({ language, missingManifest: true });
    assert.equal(broken.result.status, 1);
    assert.deepEqual(broken.invocations, []);
    assert.ok(broken.result.stderr.startsWith(catalog.errorText("tooling.dependencies.preflight_failed", "")));

    const failedInstall = run({ language, installFails: true });
    assert.equal(failedInstall.result.status, 1);
    assert.deepEqual(failedInstall.invocations, [
      ["--version"],
      guardCall,
      ["ci", "--include=dev"]
    ]);
    assert.equal(failedInstall.result.stderr.trim(), catalog.errorText("tooling.dependencies.install_failed", npmError));

    const success = run({ language });
    assert.equal(success.result.status, 0);
    assert.deepEqual(success.invocations, [
      ["--version"],
      guardCall,
      ["ci", "--include=dev"]
    ]);
    assert.equal(success.result.stderr, "");
  }
});
