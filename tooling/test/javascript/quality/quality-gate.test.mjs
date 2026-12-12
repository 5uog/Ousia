/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, posix } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { FIXTURE_CONTEXT_ENV, FIXTURE_CONTEXT_FILE } from "../fixtures/quality/context.fixture.mjs";
import { MANIFEST_PATH, PROJECT_ROOT } from "../../../repository/config/paths.mjs";
import { TOOLING_LOG_ROOT } from "../../../repository/config/logging.mjs";
import { QUALITY_REPORT } from "../../../quality/config/report.mjs";
import { STAGES, STAGE_NUMBER_WIDTH } from "../../../repository/config/stage.mjs";
import { ansi } from "../fixtures/config/terminal.fixture.mjs";
import { TERMINAL_OUTPUT, TERMINAL_SESSION } from "../../../terminal/config/presentation.mjs";
import { GATES } from "../../../quality/config/gates.mjs";
import { COMMANDS_PATH, DISPATCHER, GATE_RUNNER } from "../../../repository/config/commands.mjs";
import languageConfig from "../../../messages/config/language.cjs";
import messages from "../../../messages/src/catalog.cjs";
import { qualityGateCases as testData } from "../fixtures/quality/quality-gate.fixture.mjs";

const require = createRequire(import.meta.url);
const contextSource = require.resolve("../fixtures/quality/context.fixture.mjs");

function copyFixture(directory, target, source) {
  const destination = join(directory, target);
  mkdirSync(dirname(destination), { recursive: true });
  cpSync(source, destination);
  cpSync(contextSource, join(dirname(destination), testData.setup.contextFixtureFilename));
}

const dependencyCheck = "tooling/repository/scripts/check-dependencies.mjs";

const outputMarker = testData.setup.outputMarker;
const errorMarker = testData.setup.errorMarker;

const failedStep = testData.setup.failedStep;
const formatSteps = GATES.format;
const calculationTest = GATES["test:calculation"][0].target;
const fixtureSteps = GATES.ci.filter(({ name }) => [testData.setup.includes, failedStep, testData.setup.includesTestCalculation, testData.setup.includesSecurityAudit].includes(name));

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), testData.setup.temporaryPrefix));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  for (const path of [testData.setup.sample, testData.setup.sampleSrc, testData.setup.sampleTerminal, testData.setup.sampleConfig, testData.setup.sampleGates, GATE_RUNNER, DISPATCHER, testData.setup.sampleMessages, "tooling/build/config/paths.mjs", "tooling/build/config/data/renderer.json", testData.setup.sampleData, "src/config/storage/data/paths.json", "src/config/runtime/data/layout.json", testData.setup.samplePackageJson]) {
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
      if (target.endsWith(testData.setup.endsWith) || target.endsWith(testData.setup.endsWithTsx) || target.endsWith(testData.setup.endsWithToml) || target.endsWith(testData.setup.endsWithJson)) write(target, testData.setup.emptyFileContent);
      else mkdirSync(join(directory, target), { recursive: true });
    }
  }

  const manifest = JSON.parse(readFileSync(join(PROJECT_ROOT, testData.setup.manifestFilename), "utf8"));
  write(testData.setup.write, JSON.stringify({ version: manifest.devDependencies.eslint, bin: testData.setup.bin }));
  copyFixture(directory, testData.setup.eslintFixtureDestination, require.resolve("../fixtures/quality/eslint.fixture.mjs"));
  copyFixture(directory, testData.setup.commandFixtureDestination, require.resolve("../fixtures/quality/command.fixture.mjs"));
  copyFixture(directory, dependencyCheck, require.resolve("../fixtures/quality/dependency-check.fixture.mjs"));

  const commands = {};
  const gates = { ci: fixtureSteps, format: formatSteps, "deps:check": GATES["deps:check"] };

  for (const step of [...fixtureSteps, ...formatSteps]) {
    commands[step.name] = [
      ["node", testData.setup.sampleFixtureMjs, step.name]
    ];
    gates[step.name] = [step];
  }

  copyFixture(directory, "tooling/quality/config/gates.mjs", require.resolve("../fixtures/quality/gates.fixture.mjs"));

  commands[failedStep] = testData.setup.commandsFailedStep();

  commands["format:line-endings:check"] = [
    ["node", dependencyCheck],
    testData.setup.nestedAliasCommand()
  ];
  commands["fixture-alias"] = testData.setup.commandsFixtureAlias();

  commands["security:audit"] = testData.setup.commandsSecurityAudit();
  commands["deps:check"] = [
    ["node", dependencyCheck]
  ];

  write(COMMANDS_PATH, JSON.stringify(commands));

  const context = { outputMarker, errorMarker, payloadBytes: 2 * 1024 * 1024, eslintFailure: testData.setup.eslintFailure, dependencyFailure: testData.setup.dependencyFailure, gates, stage: testData.setup.stage };
  const updateContext = (changes = {}) => {
    Object.assign(context, changes);
    write(FIXTURE_CONTEXT_FILE, JSON.stringify(context));
  };

  updateContext();
  const environment = { ...process.env, npm_execpath: join(directory, testData.setup.npmFixtureFilename), [languageConfig.LANGUAGE_ENVIRONMENT]: testData.setup.languageConfigLANGUAGEENVIRONMENT, [FIXTURE_CONTEXT_ENV]: join(directory, FIXTURE_CONTEXT_FILE) };

  delete environment[TERMINAL_SESSION.environment];

  function run(args, colored = false, entrypoint = GATE_RUNNER) {
    const { force, disable } = TERMINAL_OUTPUT.colorEnvironment;
    const env = { ...environment, [force]: colored ? testData.setup.force : testData.setup.disableColorValue };
    delete env[disable];
    const result = spawnSync(process.execPath, [entrypoint, ...args], { cwd: directory, env, encoding: "utf8" });

    assert.ifError(result.error);

    const hidden = args[0] === "format" ? errorMarker : `${outputMarker}|${errorMarker}`;
    assert.doesNotMatch(result.stdout + result.stderr, new RegExp(`${hidden}|Error:|\\n\\s+at `));

    const root = join(directory, TOOLING_LOG_ROOT);
    const entries = readdirSync(root).sort();
    const latest = join(root, entries.at(testData.setup.at));

    return { result, latest };
  }

  return { directory, write, commands, run, updateContext };
}

function assertDiagnosticPath(run, directory, file, key, ...values) {
  const relative = posix.join(TOOLING_LOG_ROOT, basename(run.latest), file);
  const absolute = join(directory, relative);
  const output = stripVTControlCharacters(run.result.stdout + run.result.stderr);
  const expected = messages.forLanguage(testData.setup.forLanguage).logText(key, ...values, relative);

  assert.ok(output.includes(expected));
  assert.ok(!output.includes(absolute));
  assert.ok(statSync(absolute).isFile());
}

test(messages.logText("test.quality-gate.streams"), (t) => {
  const samples = testData.qualityGateStreams;
  const { run, directory, commands, write, updateContext } = fixture(t);
  const catalog = messages.forLanguage(samples.forLanguage);

  const execution = run(samples.run(), samples.forceColoredOutput);
  const { result, latest } = execution;
  assert.equal(result.status, 1);

  const report = JSON.parse(readFileSync(join(latest, QUALITY_REPORT.summary), "utf8"));

  assert.equal(report.complete, true);
  assert.equal(GATES.ci, GATES.check);
  assert.equal(report.total, fixtureSteps.length);
  assert.equal(report.passed, report.total - 1);
  assert.equal(report.failed, 1);
  const failedSummary = catalog.logText("tooling.quality.summary", samples.aggregateGateName, `${ansi.success}${report.passed}${ansi.reset}`, `${ansi.failure}${report.failed}${ansi.reset}`, report.deferred, report.total);
  assert.ok(result.stdout.includes(failedSummary));
  assert.deepEqual(report.results.map(({ name }) => name), fixtureSteps.map(({ name }) => name));

  const failed = report.results.find(({ name }) => name === failedStep);
  assert.equal(failed.exitCode, samples.expectedExitCode);
  assertDiagnosticPath(execution, directory, samples.lintLogFilename, samples.stepFailedMessage, failedStep);
  assertDiagnosticPath(execution, directory, QUALITY_REPORT.summary, samples.reportMessage);

  const log = readFileSync(failed.log, "utf8");
  assert.ok(log.includes(outputMarker) && log.includes(errorMarker));
  assert.ok(log.length > 2 * 1024 * 1024);

  const nested = readFileSync(join(latest, samples.nestedGateLogFilename), "utf8");
  assert.ok(nested.includes(samples.includes) && !nested.includes(dependencyCheck));
  assert.ok(readFileSync(join(latest, samples.securityAuditLogFilename), "utf8").includes(samples.includesAudit));

  commands[failedStep] = samples.commandsFailedStep();
  write(COMMANDS_PATH, JSON.stringify(commands));
  const success = run(samples.run(), samples.forceColoredOutput).result;
  assert.equal(success.status, 0);
  const successSummary = catalog.logText("tooling.quality.summary", samples.aggregateGateName, `${ansi.success}${report.total}${ansi.reset}`, samples.logTextFourth, samples.logTextFifth, report.total);
  assert.ok(success.stdout.includes(successSummary));

  rmSync(join(directory, calculationTest));
  const missing = run(samples.calculationGateArguments());

  assert.equal(missing.result.status, 1);
  assert.ok(readFileSync(join(missing.latest, samples.calculationLogFilename), "utf8").includes(calculationTest));
  assertDiagnosticPath(missing, directory, samples.missingCalculationLogFilename, samples.stepFailedMessage, samples.calculationGateName);

  copyFixture(directory, "tooling/repository/config/stage.mjs", require.resolve("../fixtures/quality/stage.fixture.mjs"));
  updateContext({
    stage: { STAGES, STAGE_NUMBER_WIDTH, CURRENT_STAGE: STAGES.jobs - 1 }
  });

  const deferred = run(samples.calculationGateArguments());
  const deferredReport = JSON.parse(readFileSync(join(deferred.latest, QUALITY_REPORT.summary), "utf8"));

  assert.equal(deferred.result.status, 0);
  assert.equal(deferredReport.deferred, 1);
  assert.equal(deferredReport.passed, 0);

  const deferredAggregate = run(samples.run(), samples.forceColoredOutput).result;
  const deferredSummary = catalog.logText("tooling.quality.summary", samples.aggregateGateName, `${ansi.success}${report.total - 1}${ansi.reset}`, samples.logTextFourth, `${ansi.warning}1${ansi.reset}`, report.total);
  assert.equal(deferredAggregate.status, 0);
  assert.ok(deferredAggregate.stdout.includes(deferredSummary));
});

test(messages.logText("test.quality-gate.diagnostics"), (t) => {
  const samples = testData.qualityGateDiagnostics;
  const { run, write, directory } = fixture(t);

  const direct = run([failedStep]);
  assert.equal(direct.result.status, samples.expectedStatus);
  assertDiagnosticPath(direct, directory, samples.lintLogFilename, samples.stepFailedMessage, failedStep);
  assertDiagnosticPath(direct, directory, QUALITY_REPORT.summary, samples.reportMessage);

  const dispatched = run(samples.run(), samples.forcePlainOutput, DISPATCHER);
  assert.equal(dispatched.result.status, samples.expectedDependencyFailureStatus);
  assertDiagnosticPath(dispatched, directory, samples.dependencyLogFilename, samples.stepFailedMessage, samples.dependencyGateName);

  const missing = run(samples.run());
  assert.equal(missing.result.status, samples.expectedDependencyFailureStatus);

  const invalid = run(samples.invalidLanguageArguments());
  assert.equal(invalid.result.status, 1);
  assert.match(readFileSync(join(invalid.latest, QUALITY_REPORT.initializationLog), "utf8"), samples.expectedReadFileSync());
  assertDiagnosticPath(invalid, directory, QUALITY_REPORT.initializationLog, samples.stepFailedMessage, samples.aggregateGateName);

  write(COMMANDS_PATH, samples.malformedCommandJson);

  const broken = run(samples.aggregateGateArguments());

  assert.equal(broken.result.status, 1);
  assert.match(readFileSync(join(broken.latest, QUALITY_REPORT.initializationLog), "utf8"), samples.expectedMalformedCommandDiagnostic());
});

test(messages.logText("test.quality-gate.format"), (t) => {
  const samples = testData.qualityGateFormat;
  const { run, write, commands, updateContext } = fixture(t);
  const names = samples.names();

  assert.deepEqual(formatSteps.map(({ name }) => name), names);

  updateContext(samples.updateContext());
  const success = run(samples.run());
  const report = JSON.parse(readFileSync(join(success.latest, QUALITY_REPORT.summary), "utf8"));

  assert.equal(success.result.status, 0);
  assert.equal(report.complete, true);
  assert.equal(report.passed, names.length);
  assert.deepEqual(report.results.map(({ name }) => name), names);
  assert.deepEqual(report.remaining, samples.expectedRemaining());

  for (const name of names) assert.ok(success.result.stdout.includes(` ${name}\n> `));
  for (const name of names.slice(samples.slice)) assert.ok(success.result.stdout.includes(`${outputMarker} ${name}`));

  for (const entry of report.results.slice(samples.slice)) assert.ok(readFileSync(entry.log, "utf8").includes(outputMarker));

  commands["format:json"] = samples.commandsFormatJson();
  write(COMMANDS_PATH, JSON.stringify(commands));

  const failure = run(samples.run());
  const incomplete = JSON.parse(readFileSync(join(failure.latest, QUALITY_REPORT.summary), "utf8"));

  assert.equal(failure.result.status, 1);
  assert.equal(incomplete.complete, false);
  assert.equal(incomplete.failed, 1);
  assert.deepEqual(incomplete.remaining, names.slice(samples.remainingStepStart));
  assert.equal(incomplete.results.at(samples.at).exitCode, samples.expectedExitCode);
  assert.ok(readFileSync(incomplete.results.at(samples.at).log, "utf8").includes(errorMarker));
  assert.ok(!failure.result.stdout.includes(`${outputMarker}x`));
});

function dependencyInstallationFixture(t) {
  const directory = mkdtempSync(join(tmpdir(), testData.setup.dependencyTemporaryPrefix));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const installer = "tooling/build/scripts/install-dependencies.mjs";
  const availability = "tooling/build/src/processes/availability.mjs";
  const npm = testData.setup.npm;
  const calls = testData.setup.calls;

  for (const path of [testData.setup.sample, testData.setup.sampleSrc, testData.setup.sampleTerminal, testData.setup.sampleMessages, "src/config/app/data/terminal.json", installer, MANIFEST_PATH]) {
    const destination = join(directory, path);
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(join(PROJECT_ROOT, path), destination, { recursive: true });
  }

  const manifest = JSON.parse(readFileSync(join(directory, MANIFEST_PATH), "utf8"));
  const npmVersion = manifest.engines.npm;
  const npmFailure = testData.setup.npmFailure;
  const guardCall = testData.setup.guardCall();

  function write(path, content) {
    const destination = join(directory, path);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, content);
  }

  copyFixture(directory, availability, require.resolve("../fixtures/quality/availability.fixture.mjs"));
  copyFixture(directory, npm, require.resolve("../fixtures/quality/npm.fixture.mjs"));

  function run({ language = testData.setup.sampleEn, requiredNode = process.versions.node, detectedNpm = npmVersion, versionFails = testData.setup.sampleDisabled, installFails = testData.setup.sampleDisabled, missingNpm = testData.setup.sampleDisabled, missingManifest = testData.setup.sampleDisabled } = {}) {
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
    write(calls, testData.setup.emptyFileContent);

    const env = { ...process.env, npm_execpath: join(directory, npm), [languageConfig.LANGUAGE_ENVIRONMENT]: language, [FIXTURE_CONTEXT_ENV]: join(directory, FIXTURE_CONTEXT_FILE) };
    if (missingNpm) delete env.npm_execpath;

    const result = spawnSync(process.execPath, [installer], { cwd: directory, env, encoding: "utf8" });
    assert.ifError(result.error);

    const invocations = readFileSync(join(directory, calls), "utf8").split(testData.setup.split).filter(Boolean).map((line) => JSON.parse(line));
    return { result, invocations };
  }

  return { run, npmVersion, npmFailure, guardCall };
}

test(messages.logText("test.quality-gate.toolchains"), (t) => {
  const samples = testData.qualityGateToolchains;
  const { run, npmVersion } = dependencyInstallationFixture(t);
  const mismatch = samples.mismatch;

  for (const language of languageConfig.LANGUAGES) {
    const catalog = messages.forLanguage(language);
    const nodeMismatch = run({ language, requiredNode: mismatch });

    assert.equal(nodeMismatch.result.status, 1);
    assert.deepEqual(nodeMismatch.invocations, samples.expectedInvocations());
    assert.equal(nodeMismatch.result.stderr.trim(), catalog.errorText("tooling.dependencies.preflight_failed", catalog.errorText("tooling.dependencies.node_version_mismatch", mismatch, process.versions.node)));

    const npmMismatch = run({ language, detectedNpm: mismatch });
    assert.equal(npmMismatch.result.status, 1);
    assert.deepEqual(npmMismatch.invocations, samples.npmMismatchInvocations());
    assert.equal(npmMismatch.result.stderr.trim(), catalog.errorText("tooling.dependencies.preflight_failed", catalog.errorText("tooling.dependencies.npm_version_mismatch", npmVersion, mismatch)));
  }
});

test(messages.logText("test.quality-gate.dependency-failure"), (t) => {
  const samples = testData.qualityGateDependencyFailure;
  const { run, npmFailure, guardCall } = dependencyInstallationFixture(t);

  for (const language of languageConfig.LANGUAGES) {
    const catalog = messages.forLanguage(language);
    const npmError = catalog.errorText("tooling.command", process.execPath, npmFailure);
    const versionFailure = run({ language, versionFails: samples.versionFails });

    assert.equal(versionFailure.result.status, 1);
    assert.deepEqual(versionFailure.invocations, samples.expectedInvocations());
    assert.equal(versionFailure.result.stderr.trim(), catalog.errorText("tooling.dependencies.preflight_failed", catalog.errorText("tooling.dependencies.npm_version_failed", npmError)));

    const missing = run({ language, missingNpm: samples.missingNpm });
    assert.equal(missing.result.status, 1);
    assert.deepEqual(missing.invocations, samples.noInvocations());
    assert.equal(missing.result.stderr.trim(), catalog.errorText("tooling.dependencies.preflight_failed", catalog.errorText("tooling.dependencies.npm_version_failed", catalog.errorText("tooling.requirement", samples.missingNpmEnvironmentVariable))));

    const broken = run({ language, missingManifest: samples.missingManifest });
    assert.equal(broken.result.status, 1);
    assert.deepEqual(broken.invocations, samples.noInvocations());
    assert.ok(broken.result.stderr.startsWith(catalog.errorText("tooling.dependencies.preflight_failed", samples.missingManifestCommand)));

    const failedInstall = run({ language, installFails: samples.installFails });
    assert.equal(failedInstall.result.status, 1);
    assert.deepEqual(failedInstall.invocations, [samples.versionCheckInvocation(), guardCall, samples.installationInvocation()]);
    assert.equal(failedInstall.result.stderr.trim(), catalog.errorText("tooling.dependencies.install_failed", npmError));

    const success = run({ language });
    assert.equal(success.result.status, 0);
    assert.deepEqual(success.invocations, [samples.versionCheckInvocation(), guardCall, samples.installationInvocation()]);
    assert.equal(success.result.stderr, samples.expectedStderr);
  }
});
