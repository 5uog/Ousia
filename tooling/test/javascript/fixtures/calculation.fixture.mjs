/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const calculationCases = {
  setup: {
    joinSecond: "ousia-calculation-",
    compileSources: () => ["config", "constants", "storage", "runtime", "jobs"],
    joinSecondCompiled: "compiled",
    joinSecondSrc: "src",
    joinSecondState: "state-",
    input: () => ({ kind: "add", currency: "JPY", amount: "1.2", otherCurrency: "JPY", otherAmount: "0.3" }),
    result: () => ({ kind: "money", currency: "JPY", amount: "1.5" }),
    digest: "fixture",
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
    slice: 0,
    sliceSecond: 2,
    run: "probe",
    stringify: () => ({ retained: true }),
    read: "probe",
    expectedRead: () => ({ retained: true }),
    transitionSecond: "running",
    transitionThird: "cancel_requested",
    progressSecond: () => ({ processed: 1, total: 1, stage: "calculation" }),
    expectedState: /** @type {const} */ ("queued"),
    expectedStateFailed: /** @type {const} */ ("failed"),
    expectedStateCancelled: /** @type {const} */ ("cancelled"),
    expectedStateCompleted: /** @type {const} */ ("completed"),
    transitionSecondQueued: "queued",
    transitionThirdCancelled: "cancelled"
  },

  calculationFileCommit: { from: "retained object", fromCorrupt: "corrupt", runSecond: "fixture", runSixth: "fixture", slice: 0, sliceSecond: 3 },

  calculationQueueCancel: {
    cancelled: false,
    expectedState: /** @type {const} */ ("cancelled"),
    applicationFailure: () => ({ id: "error.runtime.process" }),
    expectedStateFailed: /** @type {const} */ ("failed"),
    expectedStateCompleted: /** @type {const} */ ("completed"),
    state: "failed",
    stored: "failed",
    stateCompleted: "completed",
    storedCompleted: "completed",
    expectedErrors: () => ["error.runtime.process"],
    expectedOperations: () => ["log.job.submitted", "log.job.submitted", "log.job.submitted", "log.job.cancelled", "log.job.completed"]
  },

  calculationProtocol: { decodeEvent: "{", stringify: "result", stringifyMoney: "money", stringifyJPY: "JPY", stringifyValue15: "1.5", stringifyValue999: "999", stringifyUSD: "USD", kind: "result" },

  calculationProjection: {
    months: 1201,
    monthsValue0: 0,
    monthlyRate: "-100.0000000000000001",
    initial: "1.1",
    contribution: "-1",
    monthsValue1200: 1200,
    monthlyRateValue100: "-100",
    expectedParse: "projection",
    expectedParseJPY: "JPY",
    expectedParseValue10000: "10000",
    expectedParseValue1000: "1000",
    expectedParseValue1: "1",
    expectedParseValue2: "2",
    expectedParseValue0: "0",
    frame: "result",
    frameProjection: "projection",
    frameJPY: "JPY",
    frameValue12000: "12000",
    frameValue211: "211",
    frameValue0: "0",
    frameValue10000: "10000",
    frameValue2: "2",
    frameValue12211: "12211",
    kind: "result",
    indexReplacementCases: () => [
      [4, "USD"],
      [5, "12001"],
      [6, "212"],
      [7, "1"],
      [8, "9999"],
      [9, "3"],
      [10, "12210"]
    ],
    stringify: "progress",
    stringifyValue1: "1",
    stringifyValue3: "3",
    stringifyCalculation: "calculation",
    progressSecond: () => ({ processed: 2, total: 2, stage: "calculation" }),
    gain: "212"
  },

  calculationMonthly: {
    points: () => [
      { month: 0, amount: "10000" },
      { month: 1, amount: "11100" },
      { month: 2, amount: "12211" }
    ],
    frame: "result",
    frameProjection: "projection",
    frameJPY: "JPY",
    frameValue12000: "12000",
    frameValue211: "211",
    frameValue0: "0",
    frameValue10000: "10000",
    frameValue1: "1",
    frameValue11100: "11100",
    frameValue2: "2",
    frameValue12211: "12211",
    kind: "result",
    invalid9: "2",
    progressSecond: () => ({ processed: 2, total: 2, stage: "calculation" }),
    initial: "0",
    contribution: "1",
    monthlyRate: "0",
    months: 1200,
    from: () => ({ length: 1201 }),
    stringify: "result",
    stringifyProjection: "projection",
    stringifyJPY: "JPY",
    stringifyValue1200: "1200",
    stringifyValue0: "0"
  },

  calculationJobDelete: {
    kind: "fixture",
    from: "unrelated",
    expectedState: /** @type {const} */ ("queued"),
    transitionSecond: "queued",
    transitionThird: "cancelled",
    expectedList: () => []
  },

  calculationDeleteRecovery: {
    expectedList: () => []
  },

  calculationReset: {
    kind: "fixture",
    origin: "reset",
    from: "registered",
    writeWithFiles: "probe",
    writeWithFilesSecond: () => ({ retained: true }),
    map: "fixture",
    expectedValue: () => ({ message: "error.debug.reset.active" }),
    read: "probe",
    expectedRead: () => ({ retained: true }),
    transitionSecond: "queued",
    transitionThird: "cancelled",
    joinSecond: "sentinel",
    writeFileSyncSecond: "external",
    writeFileSyncSecondCorrupt: "corrupt",
    expectedReadFileSync: /** @type {const} */ ("external")
  },

  calculationNativeWorker: {
    runCargo: "test",
    runCargoLocked: "--locked",
    runCargoWorkspace: "--workspace",
    runCargoManifestPath: "--manifest-path",
    points: () => [
      { month: 0, amount: "10000" },
      { month: 1, amount: "11100" },
      { month: 2, amount: "12211" }
    ],
    expectedMap: () => [
      [0, 2],
      [2, 2]
    ],
    monthlyRate: "0",
    months: 13,
    kind: "projection",
    currency: "JPY",
    contributed: "23000",
    gain: "0",
    from: () => ({ length: 14 }),
    monthlyRateValue100: "-100",
    monthsValue1: 1,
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
    currencyUSD: "USD",
    initial: "1.00",
    contribution: "0.00",
    monthlyRateValue05: "0.5",
    scale: 2,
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
    initialValue0: "0",
    contributionValue1: "1",
    monthsValue1200: 1200,
    expectedLength: /** @type {const} */ (1201),
    at: -1,
    expectedAt: () => ({ month: 1200, amount: "1200" }),
    execute: () => ({ kind: "multiply", currency: "JPY", amount: "2.5", quantity: "1", scale: 0, rounding: "half_even" }),
    expectedValue: () => ({ kind: "money", currency: "JPY", amount: "2" }),
    otherCurrency: "USD",
    executeKind: () => ({ kind: "reference" }),
    expectedKind: /** @type {const} */ ("reference")
  }
};
