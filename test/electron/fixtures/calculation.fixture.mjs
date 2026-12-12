/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";

export const calculationCases = {
  setup: {
    temporaryScope: "ousia-calculation-",
    compileSources: () => ["config", "constants", "helpers", "storage", "runtime", "jobs"],
    compiledDirectory: "compiled",
    sourceDirectory: "src",
    storageScope: "state-",
    input: () => ({ kind: "add", currency: "JPY", amount: "1.2", otherCurrency: "JPY", otherAmount: "0.3" }),
    result: () => ({ kind: "money", currency: "JPY", amount: "1.5" }),
    engineIdentitySeed: "fixture",
    resources: () => ({ processes: 1 }),
    projection: () => ({ kind: "projection", currency: "JPY", initial: "10000", contribution: "1000", monthlyRate: "1", months: 2, scale: 0 }),
    projectionResult: () => ({
      kind: "projection",
      currency: "JPY",
      contributed: "12000",
      gain: "211",
      points: [
        { month: 0, amount: "10000" },
        { month: 2, amount: "12211" }
      ]
    })
  },

  calculationMigration: {
    legacyMigrationStart: 0,
    legacyMigrationEnd: 2,
    retainedSettingKey: "probe",
    retainedSettingValue: () => ({ retained: true }),
    retainedSettingReadKey: "probe",
    expectedRetainedSetting: () => ({ retained: true }),
    runningState: "running",
    cancelRequestedState: "cancel_requested",
    completedProgress: () => ({ processed: 1, total: 1, stage: "calculation" }),
    expectedQueuedState: /** @type {const} */ ("queued"),
    expectedInterruptedState: /** @type {const} */ ("failed"),
    expectedCancelledState: /** @type {const} */ ("cancelled"),
    expectedCompletedState: /** @type {const} */ ("completed"),
    queuedState: "queued",
    cancelledState: "cancelled"
  },

  calculationFileCommit: {
    retainedContent: "retained object",
    fileKind: "fixture",
    fileOrigin: "fixture",
    /** @param {string} registeredContent */
    cases: (registeredContent) => ({
      staged: { content: registeredContent, renamed: false, catalogMoved: false },
      renamed: { content: registeredContent, renamed: true, catalogMoved: false },
      catalogMoved: { content: registeredContent, renamed: true, catalogMoved: true },
      corrupted: { content: "corrupt", renamed: false, catalogMoved: false }
    }),
    expectedRecoverable: () => ["staged", "renamed", "catalogMoved"],
    expectedRejected: "corrupted"
  },

  calculationQueueCancel: {
    initialCancellationState: false,
    expectedRunningCount: 1,
    cancellationControlIndex: 0,
    failingControlIndex: 1,
    successfulControlIndex: 2,
    expectedCancelledState: /** @type {const} */ ("cancelled"),
    runtimeFailure: () => ({ id: "error.runtime.process" }),
    expectedFailedState: /** @type {const} */ ("failed"),
    expectedCompletedState: /** @type {const} */ ("completed"),
    reportedFailedState: "failed",
    persistedFailedState: "failed",
    reportedCompletedState: "completed",
    persistedCompletedState: "completed",
    expectedErrors: () => ["error.runtime.process"],
    expectedOperations: () => ["log.job.submitted", "log.job.submitted", "log.job.submitted", "log.job.cancelled", "log.job.completed"]
  },

  calculationProtocol: {
    malformedJson: readFileSync(new URL("./data/truncated-object.json.invalid", import.meta.url), "utf8").trimEnd(),
    resultEvent: "result",
    moneyResult: "money",
    matchingCurrency: "JPY",
    expectedAmount: "1.5",
    unsupportedProtocolVersion: "999",
    mismatchedCurrency: "USD",
    expectedEvent: "result",
    errorEvent: "error",
    wireKinds: () => ({ add: "add", multiply: "multiply", reference: "reference", projection: "projection", money: "money", error: "error", result: "result", progress: "progress", calculation: "calculation" }),
    acceptedErrorCodes: () => ["malformed", "version", "unknown_operation", "invalid_decimal", "overflow", "currency_mismatch", "non_finite", "reference_mismatch"],
    unsupportedErrorCode: "unsupported_error",
    acceptedRoundingModes: () => ["half_even", "toward_zero", "floor", "ceiling"],
    unsupportedRoundingMode: "unsupported_rounding"
  },

  calculationProjection: {
    excessiveHorizon: 1201,
    emptyHorizon: 0,
    belowTotalLossRate: "-100.0000000000000001",
    excessInitialPrecision: "1.1",
    negativeContribution: "-1",
    maximumHorizon: 1200,
    totalLossRate: "-100",
    expectedRequestTail: () => ["projection", "JPY", "10000", "1000", "1", "2", "0"],
    expectedResultTail: () => ["result", "projection", "JPY", "12000", "211", "0", "10000", "2", "12211"],
    expectedEvent: "result",
    corruptedResultFields: () => [
      [4, "USD"],
      [5, "12001"],
      [6, "212"],
      [7, "1"],
      [8, "9999"],
      [9, "3"],
      [10, "12210"]
    ],
    invalidProgressTail: () => ["progress", "1", "3", "calculation"],
    completedProgress: () => ({ processed: 2, total: 2, stage: "calculation" }),
    inconsistentStoredGain: "212"
  },

  calculationMonthly: {
    expectedMonthlyPoints: () => [
      { month: 0, amount: "10000" },
      { month: 1, amount: "11100" },
      { month: 2, amount: "12211" }
    ],
    sparseMonthlyPoints: () => {
      const points = new Array(3);
      points[0] = { month: 0, amount: "10000" };
      points[2] = { month: 2, amount: "12211" };
      return points;
    },
    monthlyResultTail: () => ["result", "projection", "JPY", "12000", "211", "0", "10000", "1", "11100", "2", "12211"],
    expectedEvent: "result",
    intermediateMonthFieldIndex: 9,
    duplicateFinalMonth: "2",
    completedProgress: () => ({ processed: 2, total: 2, stage: "calculation" }),
    longHorizonInitial: "0",
    longHorizonContribution: "1",
    longHorizonRate: "0",
    longHorizonMonths: 1200,
    longHorizonPointCount: () => ({ length: 1201 }),
    longResultHeader: () => ["result", "projection", "JPY", "1200", "0"]
  },

  calculationJobDelete: {
    unrelatedArtifactKind: "fixture",
    unrelatedArtifactContent: "unrelated",
    expectedRetainedState: /** @type {const} */ ("queued"),
    retainedQueuedState: "queued",
    retainedCancelledState: "cancelled",
    expectedList: () => []
  },

  calculationDeleteRecovery: {
    expectedList: () => []
  },

  calculationReset: {
    registeredFileKind: "fixture",
    registeredFileOrigin: "reset",
    registeredFileContent: "registered",
    retainedSettingKey: "probe",
    retainedSettingValue: () => ({ retained: true }),
    expectedClearedFileCount: 0,
    expectedClearedJobCount: 0,
    fileReferenceKey: "fixture",
    activeResetError: () => ({ message: "error.debug.reset.active" }),
    retainedSettingReadKey: "probe",
    expectedRetainedSetting: () => ({ retained: true }),
    queuedState: "queued",
    cancelledState: "cancelled",
    externalSentinelName: "sentinel",
    externalSentinelContent: "external",
    registeredCorruption: "corrupt",
    expectedSentinelContent: /** @type {const} */ ("external")
  },

  calculationNativeWorker: {
    cargoTestCommand: "test",
    cargoLockedFlag: "--locked",
    cargoWorkspaceFlag: "--workspace",
    cargoManifestFlag: "--manifest-path",
    expectedMonthlyPoints: () => [
      { month: 0, amount: "10000" },
      { month: 1, amount: "11100" },
      { month: 2, amount: "12211" }
    ],
    expectedProgress: () => [
      [0, 2],
      [2, 2]
    ],
    zeroGrowthRate: "0",
    zeroGrowthHorizon: 13,
    zeroGrowthResultKind: "projection",
    zeroGrowthCurrency: "JPY",
    zeroGrowthContributed: "23000",
    zeroGrowthGain: "0",
    zeroGrowthPointCount: () => ({ length: 14 }),
    zeroGrowthExpectedInitial: 10000,
    zeroGrowthExpectedContribution: 1000,
    totalLossRate: "-100",
    singlePeriod: 1,
    expectedLoss: () => ({
      kind: "projection",
      currency: "JPY",
      contributed: "11000",
      gain: "-10000",
      points: [
        { month: 0, amount: "10000" },
        { month: 1, amount: "1000" }
      ]
    }),
    roundingCurrency: "USD",
    roundingInitial: "1.00",
    roundingContribution: "0.00",
    halfMinorUnitGrowthRate: "0.5",
    roundingScale: 2,
    expectedRounding: () => ({
      kind: "projection",
      currency: "USD",
      contributed: "1.00",
      gain: "0.00",
      points: [
        { month: 0, amount: "1.00" },
        { month: 1, amount: "1.00" }
      ]
    }),
    maximumHorizonInitial: "0",
    maximumHorizonContribution: "1",
    maximumHorizonMonths: 1200,
    expectedMaximumHorizonPoints: /** @type {const} */ (1201),
    finalPointIndex: -1,
    expectedMaximumHorizonEndpoint: () => ({ month: 1200, amount: "1200" }),
    halfEvenMultiplication: () => ({ kind: "multiply", currency: "JPY", amount: "2.5", quantity: "1", scale: 0, rounding: "half_even" }),
    expectedHalfEvenResult: () => ({ kind: "money", currency: "JPY", amount: "2" }),
    negativeHalfUnit: "-2.5",
    roundingCases: () => [
      { mode: "half_even", positive: "2", negative: "-2" },
      { mode: "toward_zero", positive: "2", negative: "-2" },
      { mode: "floor", positive: "2", negative: "-3" },
      { mode: "ceiling", positive: "3", negative: "-2" }
    ],
    mismatchedCurrency: "USD",
    referenceRequest: () => ({ kind: "reference" }),
    expectedReferenceResultKind: /** @type {const} */ ("reference")
  }
};
