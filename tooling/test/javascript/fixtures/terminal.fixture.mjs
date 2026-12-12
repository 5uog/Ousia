/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const terminalCases = {
  setup: { stream: false, streamEnabled: true, sample: "1", disableColorEnvironmentValue: "0" },

  terminalSpacing: { forLanguage: "ja", qualityStepName: "build:compile", forLanguageEn: "en", from: "\n \r\n\n", join: "" },

  terminalColors: {
    qualityStepName: "build:compile",
    failureLogFilename: "fixture.log",
    deferredStageId: "0001",
    missingRequirement: "fixture",
    stdoutLine: false,
    splice: 0,
    warning: /** @type {const} */ ("npm warn fixture"),
    error: /** @type {const} */ ("npm error fixture"),
    stderrLine: true,
    terminalColors: () => ({}),
    interactiveStream: true,
    nonInteractiveStream: false,
    colorEnvironmentDisable: "",
    colorEnvironmentForce: "1",
    forcedColorDisabled: "0"
  },

  terminalSession: { step: /** @type {const} */ ("build:compile"), forcePlainOutput: false, expectedStderr: /** @type {const} */ (""), forceColoredOutput: true, failure: /** @type {const} */ ("fixture.log"), expectedStatus: /** @type {const} */ (7) },

  terminalNativeColors: {
    original: /** @type {const} */ ("\u001b[36m  • electron-builder\u001b[39m  \u001b[90mversion=\u001b[39m27.0.0-alpha.15"),
    join: "",

    runFixture: "en",
    forceColoredOutput: true,
    noFailureLog: "",
    expectedStderr: /** @type {const} */ (""),
    forcePlainOutput: false,

    colorEnvironmentNpm: "true",
    enableChildColors: true,
    trueColorDepth: 24,
    expectedValue: /** @type {const} */ ("3"),
    expectedValueAlways: /** @type {const} */ ("always"),
    colorEnvironmentCargo: "never",
    expectedValueNever: /** @type {const} */ ("never"),

    colorEnvironmentForce: "3",
    disableChildColors: false,
    expectedNoColorFlag: /** @type {const} */ ("1"),
    expectedValueFalse: /** @type {const} */ ("false"),

    forcedColorDepth: "2",
    expectedForcedColorDepth: /** @type {const} */ ("2"),
    colorEnvironmentDisable: ""
  },

  terminalSemanticColors: { signedManifestPath: "dist/Ousia.exe.update.json", summaryLogPath: "logs/summary.json", stdoutLine: false, stderrLine: true, splice: 0 },

  terminalProjectPaths: {
    pathCases: () => ["README.md", "src/ui/shell/app.tsx", "engine/Cargo.toml", "resources/assets", "docs/security/threat-model.md", "dist/Ousia.AppImage", "build-artifacts/distribution.json", "logs/summary.json", "tooling/exporter/output/Ousia_root_both.md"],
    expectedDisplayProjectPath: /** @type {const} */ ("."),
    parentDirectory: "..",
    externalDirectory: "external",
    externalFilename: "output.md",
    displayProjectPath: "../external/output.md"
  },

  terminalProjectPathStreams: {
    stream: false,
    streamEnabled: true,

    sourceDirectory: "src",
    userInterfaceDirectory: "ui",
    shellDirectory: "shell",
    applicationFilename: "app.tsx",
    join: "src",
    uiDirectory: "ui",
    relativeShellDirectory: "shell",
    relativeApplicationFilename: "app.tsx",

    parentDirectory: "..",
    externalDirectory: "external",
    externalFilename: "file.ts",
    joinSample: "/",
    slice: 0,

    filenameWithSpaces: "file with spaces.txt",
    readmeFilename: "README.md",
    expectedLines: "src/ui/shell/app.tsx:4:2\n",
    expectedRelativeReadmeLine: "README.md\n",

    runFixture: "en",
    forcePlainOutput: false,
    expectedStatus: /** @type {const} */ (7)
  }
};
