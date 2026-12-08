/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const TERMINAL_SESSION = Object.freeze({ environment: "OUSIA_TERMINAL_SESSION", active: "1", failureExitCode: 1, signalExitBase: 128, signals: /** @type {readonly NodeJS.Signals[]} */ (Object.freeze(["SIGINT", "SIGTERM"])) });

export const TERMINAL_OUTPUT = Object.freeze({
  encoding: "utf8",
  lineBreak: "\n",

  ansi: Object.freeze({ success: "\u001b[32m", failure: "\u001b[31m", warning: "\u001b[33m", information: "\u001b[36m", reset: "\u001b[0m" }),
  sgrPattern: /(\u001b\[[0-9;:]*m)/u,
  colorEnvironment: Object.freeze({ force: "FORCE_COLOR", disable: "NO_COLOR", npm: "npm_config_color", cargo: "CARGO_TERM_COLOR", enabled: "1", disabled: "0", forceFalse: "false", npmEnabled: "always", npmDisabled: "false", npmAuto: "true", cargoEnabled: "always", cargoDisabled: "never", cargoAuto: "auto", colorDepth: Object.freeze({ 4: "1", 8: "2", 24: "3" }) }),

  catalogueStatus: Object.freeze({ success: Object.freeze(["tooling.quality.step_passed", "tooling.verified", "tooling.quality.lint_css.log_03", "tooling.format.completed", "tooling.format.rewritten", "tooling.normalize_text_files.log_01", "tooling.verify.exporter", "tooling.verify.cargo", "tooling.png_to_svg.sync_completed", "tooling.png_to_svg.synced_asset", "tooling.build.update_signed", "exportWritten"]), failure: Object.freeze(["tooling.quality.step_failed", "tooling.quality.lint_css.log_01"]), warning: Object.freeze(["tooling.quality.step_deferred", "tooling.pending", "tooling.format.remaining", "tooling.build.update_unsigned"]), information: Object.freeze(["tooling.quality.report", "tooling.dev.launch", "tooling.dev.rebuild"]) }),

  externalStatus: Object.freeze({ failure: /^(?:[✖✗×]\s|not ok\s+\d+\b|(?:ℹ\s+)?fail\s+[1-9]\d*\b|(?:npm\s+|•\s+)?(?:error|fatal|(?:aggregate|assertion|type|range|syntax|reference|eval|uri)error)\b|.*?:\s+error\s+TS\d+\b)/iu, warning: /^(?:(?:npm\s+|•\s+)?warn(?:ing)?\b|•\s+(?:signing skipped|duplicate dependency references|installer copy .* skipped)\b|(?:ℹ\s+)?(?:cancelled|skipped|todo)\s+[1-9]\d*\b|(?:found\s+)?[1-9]\d*\s+vulnerabilit(?:y|ies)\b)/iu, success: /^(?:[✔✓]\s|ok\s+\d+\b|(?:ℹ\s+)?pass\s+[1-9]\d*\b|found 0 vulnerabilities\s*$)/iu, information: /^(?:vite v\d|transforming\.\.\.|rendering chunks\.\.\.|computing gzip size\.\.\.|downloading electron binary\.\.\.|•\s+|ℹ\s+(?:tests|suites|duration_ms)\s|(?:added|removed|changed|audited)\s+\d+\s+packages?\b)/iu })
});
