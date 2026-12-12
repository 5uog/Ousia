/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const operationLoggingCases = {
  settingsDesktopLogs: {
    connect: "alwaysOnTop",
    key: /** @type {const} */ ("alwaysOnTop"),
    value: true,
    expectedMap: () => ["log.desktop.saved", "log.desktop.applied"],
    expectedStatus: /** @type {const} */ ("applied"),
    applyStored: "alwaysOnTop",
    keyBackground: /** @type {const} */ ("background"),
    at: -1,
    expectedId: /** @type {const} */ ("log.desktop.saved"),
    expectedStatusPending: /** @type {const} */ ("pending"),
    recordEffective: "background",
    disabledBackgroundState: false,
    effectiveBackgroundEnabled: true,
    expectedIdLogDesktopApplied: /** @type {const} */ ("log.desktop.applied"),
    valueDisabled: false
  },

  settingsLogLocalization: {
    informationalSettingLog: () => /^log\.(?:appearance\.|desktop\.(?:saved|applied|adjusted)$|splash\.(?:animated|static)$|window\.startup_state\.explicit_reveal$|app\.icon\.)/u,
    incidentalQualification: () => /ただし|但し|次回(?:起動|表示|計算)時に|直ちに適用|\b(?:however|nevertheless|provided that|will be applied)\b/iu,
    expectedTemplate: () => /^[^.。]+[.。]$/u,
    size: () => ({ width: 1480, height: 1200 }),
    fitted: () => ({ width: 1201, height: 960 }),
    displayIdentifier: /** @type {const} */ (42),
    confirmationStyle: () => ["system", "application"],
    confirmQuit: () => [true, false],
    windowFade: () => [false, true],
    restorePage: () => [true, false],
    startupPage: () => ["jobs", "logs", "settings:theme"],
    login: () => [true, false],
    background: () => [true, false],
    alwaysOnTop: () => [true, false],
    startupFocus: () => [true, false],
    startupState: () => ["normal", "maximized", "minimized", "fullscreen"],
    tray: () => [true, false],
    titleBar: () => ["system", "custom"],
    rememberPosition: () => [true, false],
    rememberSize: () => [true, false],
    sizeLocked: () => [true, false],
    display: "primary",
    displayPrevious: "previous",
    closeBehavior: () => ["quit", "tray"],
    at: -1,
    expectedId: /** @type {const} */ ("log.desktop.applied"),
    internalRevisionKey: "revision",
    recordEffective: "defaultSize",
    expectedIdLogDesktopAdjusted: /** @type {const} */ ("log.desktop.adjusted"),
    desktopLogSubject: "defaultSize",
    desktopValueMessage: "previous",
    id: "ui.desktop.dimensions",
    expectedCount: /** @type {const} */ (2),
    expectedLength: /** @type {const} */ (2)
  },

  settingsApplicationFailure: {
    recordEffective: "display",
    unavailableDisplayValue: null,
    unsupportedDesktopError: "error.desktop.unsupported",
    at: -1,
    expectedId: /** @type {const} */ ("log.desktop.failed"),
    desktopLogSubject: "display",
    unsupportedDesktopMessage: () => ({ id: "error.desktop.unsupported" }),
    level: "warning",
    connect: "login",
    applicationFailure: () => ({ id: /** @type {const} */ ("error.desktop.unsupported") }),
    key: /** @type {const} */ ("login"),
    value: true,
    expectedStatus: /** @type {const} */ ("failed"),
    desktopLogSubjectLogin: "login",
    precedingLogIndex: -2,
    expectedIdLogDesktopSaved: /** @type {const} */ ("log.desktop.saved"),
    desktopLogValue: true,
    isRequest: "reportClientFailure",
    input: "error.app.icon.decode_failed",
    inputArbitrary: "arbitrary",
    inputErrorDetail: () => ({ error: null, detail: "fixture" }),
    unrecognizedErrorWithDetail: () => ({ error: "arbitrary", detail: "fixture" })
  },

  settingsDiagnosticAggregation: {
    message: () => ({
      id: "log.settings.operation.failed",
      params: {
        operation: { id: "ui.log.operation.appearance" }
      }
    }),
    repeatCount: /** @type {const} */ (6),
    recoveryDiagnosticMessage: () => ({ id: "error.desktop.recovery" }),
    conflictDiagnosticMessage: () => ({ id: "error.settings.conflict" }),
    errorSeverity: "error",
    appendFourth: "ipc",
    at: -1,
    level: "error",
    warningSeverity: "warning",
    expectedLength: /** @type {const} */ (3),
    expectedLevel: /** @type {const} */ ("error")
  }
};
