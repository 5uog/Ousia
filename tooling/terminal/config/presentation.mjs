/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const TERMINAL_SESSION = Object.freeze({ environment: "OUSIA_TERMINAL_SESSION", active: "1", failureExitCode: 1, signalExitBase: 128, signals: /** @type {readonly NodeJS.Signals[]} */ (Object.freeze(["SIGINT", "SIGTERM"])) });

export const TERMINAL_OUTPUT = Object.freeze({
  encoding: "utf8",
  lineBreak: "\n",

  ansi: Object.freeze({ success: "\u001b[32m", failure: "\u001b[31m", warning: "\u001b[33m", reset: "\u001b[0m", sgrPattern: /(\u001b\[[0-9;:]*m)/u }),
  colorEnvironment: Object.freeze({ force: "FORCE_COLOR", disable: "NO_COLOR", npm: "npm_config_color", enabled: "1", disabled: "0", npmEnabled: "always", npmDisabled: "false", npmAuto: "true", colorDepth: Object.freeze({ 4: "1", 8: "2", 24: "3" }) }),

  catalogueStatus: Object.freeze({ success: Object.freeze(["tooling.quality.step_passed", "tooling.verified", "tooling.quality.lint_css.log_03"]), failure: Object.freeze(["tooling.quality.step_failed", "tooling.quality.lint_css.log_01"]), warning: Object.freeze(["tooling.quality.step_deferred", "tooling.pending", "tooling.format.remaining"]) }),

  externalStatus: Object.freeze({ success: /^(?:[✔✓]\s|ok\s+\d+\b|found 0 vulnerabilities\s*$)/u, failure: /^(?:[✖✗×]\s|not ok\s+\d+\b|(?:npm\s+)?(?:error|fatal|(?:type|range|syntax|reference)error)\b|.*?:\s+error\s+TS\d+\b)/iu, warning: /^(?:npm\s+)?warn(?:ing)?\b/iu })
});
