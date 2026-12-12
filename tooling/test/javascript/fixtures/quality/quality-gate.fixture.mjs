/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const qualityGateCases = {
  setup: {
    joinSecond: "context.fixture.mjs",
    outputMarker: /** @type {const} */ ("quality-fixture-stdout"),
    errorMarker: /** @type {const} */ ("quality-fixture-stderr"),
    failedStep: /** @type {const} */ ("lint:js"),
    includes: "format:line-endings:check",
    includesTestCalculation: "test:calculation",
    includesSecurityAudit: "security:audit",
    joinSecondOusiaQuality: "ousia-quality-",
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
    writeSecond: "",
    joinSecondPackageJson: "package.json",
    write: "node_modules/eslint/package.json",
    bin: "fixture.mjs",
    copyFixtureSecond: "node_modules/eslint/fixture.mjs",
    copyFixtureSecondFixtureMjs: "fixture.mjs",
    sampleFixtureMjs: "fixture.mjs",
    commandsFailedStep: () => [
      ["cli", "eslint"]
    ],
    sample2: () => ["script", "fixture-alias"],
    commandsFixtureAlias: () => [
      ["node", "fixture.mjs", "nested"]
    ],
    commandsSecurityAudit: () => [
      ["npm", "audit"]
    ],
    eslintFailure: 7,
    dependencyFailure: 9,
    stage: null,
    joinSecondFixtureMjs: "fixture.mjs",
    languageConfigLANGUAGEENVIRONMENT: "en",
    force: "1",
    forceValue0: "0",
    at: -1,
    forLanguage: "en",
    joinSecondOusiaDependencyInstallation: "ousia-dependency-installation-",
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
    runSecond: true,
    logTextSecond: "ci",
    expectedExitCode: /** @type {const} */ (7),
    assertDiagnosticPathThird: "lint-js.log",
    assertDiagnosticPathFourth: "tooling.quality.step_failed",
    assertDiagnosticPathFourthToolingQualityReport: "tooling.quality.report",
    joinSecond: "format-line-endings-check.log",
    includes: "nested",
    joinSecondSecurityAuditLog: "security-audit.log",
    includesAudit: "audit",
    commandsFailedStep: () => [
      ["node", "fixture.mjs"]
    ],
    logTextFourth: 0,
    logTextFifth: 0,
    run2: () => ["test:calculation"],
    joinSecondTestCalculationLog: "test-calculation.log",
    assertDiagnosticPathThirdTestCalculationLog: "test-calculation.log",
    assertDiagnosticPathFifth: "test:calculation"
  },

  qualityGateDiagnostics: {
    expectedStatus: /** @type {const} */ (7),
    assertDiagnosticPathThird: "lint-js.log",
    assertDiagnosticPathFourth: "tooling.quality.step_failed",
    assertDiagnosticPathFourthToolingQualityReport: "tooling.quality.report",
    run: () => ["deps:check"],
    runSecond: false,
    expectedStatusValue9: /** @type {const} */ (9),
    assertDiagnosticPathThirdDepsCheckLog: "deps-check.log",
    assertDiagnosticPathFifth: "deps:check",
    run2: () => ["ci", "--lang", "invalid"],
    expectedReadFileSync: () => /invalid/u,
    assertDiagnosticPathFifthCi: "ci",
    writeSecond: "{",
    run3: () => ["ci"],
    expectedReadFileSync2: () => /SyntaxError/u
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
    sliceValue4: 4,
    at: -1,
    expectedExitCode: /** @type {const} */ (7)
  },

  qualityGateToolchains: {
    mismatch: /** @type {const} */ ("0.0.0"),
    expectedInvocations: () => [],
    expectedInvocations2: () => [
      ["--version"]
    ]
  },

  qualityGateDependencyFailure: {
    versionFails: true,
    expectedInvocations: () => [
      ["--version"]
    ],
    missingNpm: true,
    expectedInvocations2: () => [],
    errorTextSecond: "npm_execpath",
    missingManifest: true,
    errorTextSecondEmpty: "",
    installFails: true,
    expectedInvocations3: () => ["--version"],
    expectedInvocations4: () => ["ci", "--include=dev"],
    expectedStderr: /** @type {const} */ ("")
  }
};
