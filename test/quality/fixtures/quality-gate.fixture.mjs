/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { FIXTURE_CONTEXT_ENV, FIXTURE_CONTEXT_FILE } from "./context.fixture.mjs";
import { PROJECT_ROOT, MANIFEST_PATH } from "../../../tooling/shared/project/config/paths.mjs";
import { TERMINAL_OUTPUT, TERMINAL_SESSION } from "../../../tooling/shared/terminal/config/presentation.mjs";
import { GATES } from "../../../tooling/automation/quality/config/gates.mjs";
import { COMMANDS_PATH, DISPATCHER, GATE_RUNNER } from "../../../tooling/automation/repository/config/commands.mjs";
import languageConfig from "../../../tooling/shared/messages/config/language.cjs";

export const qualityGateCases = {
  setup: {
    dependencyCheck: "tooling/automation/repository/scripts/check-dependencies.mjs",
    payloadBytes: 2 * 1024 * 1024,
    contextFixtureFilename: "context.fixture.mjs",
    outputMarker: /** @type {const} */ ("quality-fixture-stdout"),
    errorMarker: /** @type {const} */ ("quality-fixture-stderr"),
    failedStep: /** @type {const} */ ("lint:js"),
    includes: "format:line-endings:check",
    includesTestCalculation: "test:calculation",
    includesSecurityAudit: "security:audit",
    temporaryPrefix: "ousia-quality-",
    sampleProject: "tooling/shared/project",
    sampleRepository: "tooling/automation/repository",
    sampleTerminal: "tooling/shared/terminal",
    sampleConfig: "tooling/automation/quality/config",
    sampleGates: "tooling/automation/quality/gates",
    sampleMessages: "tooling/shared/messages",
    sampleData: "src/config/app/data",
    samplePackageJson: "package.json",
    endsWith: ".mjs",
    endsWithTsx: ".tsx",
    endsWithToml: ".toml",
    endsWithJson: ".json",
    emptyFileContent: "",
    manifestFilename: "package.json",
    write: "node_modules/eslint/package.json",
    bin: "fixture.mjs",
    eslintFixtureDestination: "node_modules/eslint/fixture.mjs",
    commandFixtureDestination: "fixture.mjs",
    sampleFixtureMjs: "fixture.mjs",
    commandsFailedStep: () => [
      ["cli", "eslint"]
    ],
    nestedAliasCommand: () => ["script", "fixture-alias"],
    commandsFixtureAlias: () => [
      ["node", "fixture.mjs", "nested"]
    ],
    commandsSecurityAudit: () => [
      ["npm", "audit"]
    ],
    eslintFailure: 7,
    dependencyFailure: 9,
    stage: null,
    npmFixtureFilename: "fixture.mjs",
    languageConfigLANGUAGEENVIRONMENT: "en",
    force: "1",
    disableColorValue: "0",
    at: -1,
    forLanguage: "en",
    dependencyTemporaryPrefix: "ousia-dependency-installation-",
    npm: /** @type {const} */ ("npm-fixture.mjs"),
    calls: /** @type {const} */ ("calls.jsonl"),
    npmFailure: /** @type {const} */ (7),
    guardCall: () => ["requireDependencyIdle"],
    sampleEn: "en",
    sampleDisabled: false,
    split: "\n"
  },

  qualityGateStreams: {
    forLanguage: "en",
    run: () => ["ci"],
    forceColoredOutput: true,
    aggregateGateName: "ci",
    expectedExitCode: /** @type {const} */ (7),
    lintLogFilename: "lint-js.log",
    stepFailedMessage: "tooling.quality.step_failed",
    reportMessage: "tooling.quality.report",
    nestedGateLogFilename: "format-line-endings-check.log",
    includes: "nested",
    securityAuditLogFilename: "security-audit.log",
    includesAudit: "audit",
    commandsFailedStep: () => [
      ["node", "fixture.mjs"]
    ],
    expectedFailedSteps: 0,
    expectedDeferredSteps: 0,
    calculationGateArguments: () => ["test:calculation"],
    calculationLogFilename: "test-calculation.log",
    missingCalculationLogFilename: "test-calculation.log",
    calculationGateName: "test:calculation"
  },

  qualityGateDiagnostics: {
    expectedStatus: /** @type {const} */ (7),
    lintLogFilename: "lint-js.log",
    stepFailedMessage: "tooling.quality.step_failed",
    reportMessage: "tooling.quality.report",
    run: () => ["deps:check"],
    forcePlainOutput: false,
    expectedDependencyFailureStatus: /** @type {const} */ (9),
    dependencyLogFilename: "deps-check.log",
    dependencyGateName: "deps:check",
    invalidLanguageArguments: () => ["ci", "--lang", "invalid"],
    expectedReadFileSync: () => /invalid/u,
    aggregateGateName: "ci",
    malformedCommandJson: "{",
    aggregateGateArguments: () => ["ci"],
    expectedMalformedCommandDiagnostic: () => /SyntaxError/u
  },

  qualityGateFormat: {
    names: () => ["deps:check", "format:line-endings", "format:prettier", "format:json", "format:js", "format:python", "format:css", "format:rust"],
    updateContext: () => ({ dependencyFailure: 0 }),
    run: () => ["format"],
    expectedRemaining: () => [],
    slice: 1,
    commandsFormatJson: () => [
      ["cli", "eslint"]
    ],
    remainingStepStart: 4,
    at: -1,
    expectedExitCode: /** @type {const} */ (7)
  },

  qualityGateToolchains: {
    mismatch: /** @type {const} */ ("0.0.0"),
    expectedInvocations: () => [],
    npmMismatchInvocations: () => [
      ["--version"]
    ]
  },

  qualityGateDependencyFailure: {
    versionFails: true,
    expectedInvocations: () => [
      ["--version"]
    ],
    missingNpm: true,
    noInvocations: () => [],
    missingNpmEnvironmentVariable: "npm_execpath",
    missingManifest: true,
    missingManifestCommand: "",
    installFails: true,
    versionCheckInvocation: () => ["--version"],
    installationInvocation: () => ["ci", "--include=dev"],
    expectedStderr: /** @type {const} */ ("")
  }
};

const testData = qualityGateCases;
const require = createRequire(import.meta.url);
const contextSource = require.resolve("./context.fixture.mjs");

export function copyFixture(directory, target, source) {
  const destination = join(directory, target);
  mkdirSync(dirname(destination), { recursive: true });
  cpSync(source, destination);
  cpSync(contextSource, join(dirname(destination), testData.setup.contextFixtureFilename));
}

const dependencyCheck = testData.setup.dependencyCheck;
const outputMarker = testData.setup.outputMarker;
const errorMarker = testData.setup.errorMarker;
const failedStep = testData.setup.failedStep;
const formatSteps = GATES.format;
const fixtureSteps = GATES.ci.filter(({ name }) => [testData.setup.includes, failedStep, testData.setup.includesTestCalculation, testData.setup.includesSecurityAudit].includes(name));

export function createQualityGateFixture(t) {
  const directory = mkdtempSync(join(tmpdir(), testData.setup.temporaryPrefix));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  for (const path of [testData.setup.sampleProject, testData.setup.sampleRepository, testData.setup.sampleTerminal, testData.setup.sampleConfig, testData.setup.sampleGates, GATE_RUNNER, DISPATCHER, testData.setup.sampleMessages, "tooling/automation/build/config/paths.mjs", "tooling/automation/build/config/data/renderer.json", testData.setup.sampleData, "src/config/storage/data/paths.json", "src/config/runtime/data/layout.json", testData.setup.samplePackageJson]) {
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
  copyFixture(directory, testData.setup.eslintFixtureDestination, require.resolve("./eslint.fixture.mjs"));
  copyFixture(directory, testData.setup.commandFixtureDestination, require.resolve("./command.fixture.mjs"));
  copyFixture(directory, dependencyCheck, require.resolve("./dependency-check.fixture.mjs"));

  const commands = {};
  const gates = { ci: fixtureSteps, format: formatSteps, "deps:check": GATES["deps:check"] };

  for (const step of [...fixtureSteps, ...formatSteps]) {
    commands[step.name] = [
      ["node", testData.setup.sampleFixtureMjs, step.name]
    ];
    gates[step.name] = [step];
  }

  copyFixture(directory, "tooling/automation/quality/config/gates.mjs", require.resolve("./gates.fixture.mjs"));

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

  const context = { outputMarker, errorMarker, payloadBytes: testData.setup.payloadBytes, eslintFailure: testData.setup.eslintFailure, dependencyFailure: testData.setup.dependencyFailure, gates, stage: testData.setup.stage };
  const updateContext = (changes = {}) => {
    Object.assign(context, changes);
    write(FIXTURE_CONTEXT_FILE, JSON.stringify(context));
  };

  updateContext();
  const environment = { ...process.env, npm_execpath: join(directory, testData.setup.npmFixtureFilename), [languageConfig.LANGUAGE_ENVIRONMENT]: testData.setup.languageConfigLANGUAGEENVIRONMENT, [FIXTURE_CONTEXT_ENV]: join(directory, FIXTURE_CONTEXT_FILE) };

  delete environment[TERMINAL_SESSION.environment];

  function execute(args, colored = false, entrypoint = GATE_RUNNER) {
    const { force, disable } = TERMINAL_OUTPUT.colorEnvironment;
    const env = { ...environment, [force]: colored ? testData.setup.force : testData.setup.disableColorValue };
    delete env[disable];
    return spawnSync(process.execPath, [entrypoint, ...args], { cwd: directory, env, encoding: "utf8" });
  }

  return { directory, write, commands, execute, updateContext };
}

export function createDependencyInstallationFixture(t) {
  const directory = mkdtempSync(join(tmpdir(), testData.setup.dependencyTemporaryPrefix));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const installer = "tooling/automation/build/scripts/install-dependencies.mjs";
  const availability = "tooling/automation/build/processes/availability.mjs";
  const npm = testData.setup.npm;
  const calls = testData.setup.calls;

  for (const path of [testData.setup.sampleProject, testData.setup.sampleTerminal, testData.setup.sampleMessages, "src/config/app/data/terminal.json", installer, MANIFEST_PATH]) {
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

  copyFixture(directory, availability, require.resolve("./availability.fixture.mjs"));
  copyFixture(directory, npm, require.resolve("./npm.fixture.mjs"));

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

    const invocations = readFileSync(join(directory, calls), "utf8").split(testData.setup.split).filter(Boolean).map((line) => JSON.parse(line));
    return { result, invocations };
  }

  return { run, npmVersion, npmFailure, guardCall };
}
