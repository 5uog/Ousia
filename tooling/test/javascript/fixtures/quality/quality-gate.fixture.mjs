/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const qualityGateCases = {
  setup: {
    contextFixtureFilename: "context.fixture.mjs",
    outputMarker: /** @type {const} */ ("quality-fixture-stdout"),
    errorMarker: /** @type {const} */ ("quality-fixture-stderr"),
    failedStep: /** @type {const} */ ("lint:js"),
    includes: "format:line-endings:check",
    includesTestCalculation: "test:calculation",
    includesSecurityAudit: "security:audit",
    temporaryPrefix: "ousia-quality-",
    sample: "tooling/repository/config",
    sampleSrc: "tooling/repository/src",
    sampleTerminal: "tooling/terminal",
    sampleConfig: "tooling/quality/config",
    sampleGates: "tooling/quality/src/gates",
    sampleMessages: "tooling/messages",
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
    logTextFourth: 0,
    logTextFifth: 0,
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
