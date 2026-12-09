/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

const ANSI_ESCAPE = "\u001b";

export const TERMINAL_SESSION = Object.freeze({ environment: "OUSIA_TERMINAL_SESSION", active: "1", failureExitCode: 1, signalExitBase: 128, signals: /** @type {readonly NodeJS.Signals[]} */ (Object.freeze(["SIGINT", "SIGTERM"])) });

export const TERMINAL_OUTPUT = Object.freeze({
  encoding: "utf8",
  lineBreak: "\n",

  ansiEscape: ANSI_ESCAPE,
  ansi: Object.freeze({ success: `${ANSI_ESCAPE}[32m`, failure: `${ANSI_ESCAPE}[31m`, warning: `${ANSI_ESCAPE}[33m`, information: `${ANSI_ESCAPE}[36m`, reset: `${ANSI_ESCAPE}[0m` }),
  sgrSuffixPattern: /\[[0-9;:]*m/gu,
  colorEnvironment: Object.freeze({ force: "FORCE_COLOR", disable: "NO_COLOR", npm: "npm_config_color", cargo: "CARGO_TERM_COLOR", enabled: "1", disabled: "0", forceFalse: "false", npmEnabled: "always", npmDisabled: "false", npmAuto: "true", cargoEnabled: "always", cargoDisabled: "never", cargoAuto: "auto", colorDepth: Object.freeze({ 4: "1", 8: "2", 24: "3" }) }),

  catalogueStatus: Object.freeze({ success: Object.freeze(["tooling.quality.step_passed", "tooling.verified", "tooling.quality.lint_css.log_03", "tooling.format.completed", "tooling.format.rewritten", "tooling.normalize_text_files.log_01", "tooling.verify.exporter", "tooling.verify.cargo", "tooling.png_to_svg.sync_completed", "tooling.png_to_svg.synced_asset", "tooling.build.update_signed", "exportWritten"]), failure: Object.freeze(["tooling.quality.step_failed", "tooling.quality.lint_css.log_01"]), warning: Object.freeze(["tooling.quality.step_deferred", "tooling.pending", "tooling.format.remaining", "tooling.build.update_unsigned"]), information: Object.freeze(["tooling.quality.report", "tooling.dev.launch", "tooling.dev.rebuild"]) }),

  externalStatus: Object.freeze({
    failure: /^(?:[\u2716\u2717×]\s|not ok\s+\d+\b|(?:\u2139\s+)?fail\s+[1-9]\d*\b|(?:npm\s+|•\s+)?(?:error|fatal|(?:aggregate|assertion|type|range|syntax|reference|eval|uri)error)\b|.*?:\s+error\s+TS\d+\b)/iu,
    warning: /^(?:(?:npm\s+|•\s+)?warn(?:ing)?\b|•\s+(?:signing skipped|duplicate dependency references|installer copy .* skipped)\b|(?:\u2139\s+)?(?:cancelled|skipped|todo)\s+[1-9]\d*\b|(?:found\s+)?[1-9]\d*\s+vulnerabilit(?:y|ies)\b)/iu,

    success: /^(?:[\u2714\u2713]\s|ok\s+\d+\b|(?:\u2139\s+)?pass\s+[1-9]\d*\b|found 0 vulnerabilities\s*$)/iu,
    information: /^(?:vite v\d|transforming\.\.\.|rendering chunks\.\.\.|computing gzip size\.\.\.|downloading electron binary\.\.\.|•\s+|\u2139\s+(?:tests|suites|duration_ms)\s|(?:added|removed|changed|audited)\s+\d+\s+packages?\b)/iu
  })
});
