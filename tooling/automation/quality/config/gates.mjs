/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { STAGES } from "../../../shared/repository/config/stage.mjs";
import { BUILD_PATHS } from "../../build/config/paths.mjs";
import { COMMANDS } from "../../../shared/repository/config/commands.mjs";

/** @param {string} name @param {string | null} target @param {number} requiredFrom */
const step = (name, target = null, requiredFrom = STAGES.tooling) => Object.freeze({ name, target, requiredFrom });

const css = [step("lint:css:style", BUILD_PATHS.styles, STAGES.desktop), step("lint:css:structure", BUILD_PATHS.styles, STAGES.desktop)];
const lint = [
  step("lint:js"),
  step("lint:python"),
  ...css,
  step("lint:html", BUILD_PATHS.document, STAGES.desktop),

  step("lint:md"),
  step("lint:spell"),

  step("typecheck"),
  step("lint:rust", BUILD_PATHS.native, STAGES.native)
];

const verify = [
  step("verify:package"),
  step("verify:dependencies"),
  step("verify:repository"),
  step("verify:changelog"),
  step("verify:architecture"),
  step("verify:messages"),
  step("verify:cargo", BUILD_PATHS.native, STAGES.native),

  step("verify:assets:svg", BUILD_PATHS.assetManifest, STAGES.desktop),
  step("build:verify"),
  step("export:verify"),

  step("test:build-info", COMMANDS["test:build-info"][0][1], STAGES.desktop),
  step("test:settings", COMMANDS["test:settings"][0][1], STAGES.desktop),
  step("test:calculation", COMMANDS["test:calculation"][0][1], STAGES.jobs)
];

const format = [
  step("format:line-endings:check"),
  step("format:prettier:check"),
  step("format:json:check"),

  step("format:js:check"),
  step("format:python:check"),
  step("format:rust:check", BUILD_PATHS.native, STAGES.native)
];

const preflight = step("deps:check");
const formatWrite = [
  step("format:line-endings"),
  step("format:prettier"),
  step("format:json"),

  step("format:js"),
  step("format:python"),
  step("format:css", BUILD_PATHS.styles, STAGES.desktop),
  step("format:rust", BUILD_PATHS.native, STAGES.native)
];

const check = [...format, ...lint, ...verify, step("security:audit")];
const standalone = [...check, ...formatWrite, preflight, step("security:audit:prod"), step("test:compatibility"), step("verify:licenses")];

export const GATES = Object.freeze({
  ...Object.fromEntries(standalone.map((entry) => [
    entry.name,
    [entry]
  ])),
  format: [preflight, ...formatWrite],
  lint: [preflight, ...lint],
  "lint:css": [preflight, ...css],
  "format:check": [preflight, ...format, step("lint:js"), step("lint:python"), ...css],
  verify,
  check,
  ci: check
});
