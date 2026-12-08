/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { createTerminalRenderer, terminalColors } from "../../../terminal/src/render.mjs";
import { TERMINAL_OUTPUT, TERMINAL_SESSION } from "../../../terminal/config/presentation.mjs";
import { MANIFEST_PATH, PROJECT_ROOT } from "../../../repository/config/paths.mjs";
import { PRODUCT_NAME } from "../../../repository/config/manifest.mjs";
import { readJson } from "../../../repository/src/metadata/manifest.mjs";
import languageConfig from "../../../messages/config/language.cjs";
import messages from "../../../messages/src/catalog.cjs";

const require = createRequire(import.meta.url);
const { colorEnvironment } = TERMINAL_OUTPUT;
const ansi = Object.freeze({ success: "\u001b[32m", failure: "\u001b[31m", warning: "\u001b[33m", reset: "\u001b[0m" });
const plain = { output: false, diagnostic: false };
const colored = { output: true, diagnostic: true };

function rendered(colors = plain) {
  const lines = [];
  const renderer = createTerminalRenderer((text) => lines.push(text), (text) => lines.push(text), colors);
  return { lines, renderer, stdout: renderer.stream(false), stderr: renderer.stream(true) };
}

test(messages.logText("test.terminal.spacing"), () => {
  const { lines, stdout, stderr } = rendered();
  const first = messages.forLanguage("ja").logText("tooling.quality.step_passed", "build:compile");
  const second = messages.forLanguage("en").logText("tooling.dev.launch", PRODUCT_NAME);
  const bytes = Buffer.from(`\r\n\r\n${first}\r`);

  for (const byte of bytes) stdout.write(Buffer.from([byte]));
  stdout.write(Buffer.from("\n \r\n\n"));
  stderr.write(Buffer.from(`${ansi.reset}\n`));
  stdout.write(Buffer.from(`${second}\n\n\n`));
  stdout.end();
  stderr.end();

  assert.equal(lines.join(""), `${first}\n\n${second}\n`);
});

test(messages.logText("test.terminal.colors"), () => {
  const { lines, renderer } = rendered(colored);

  for (const language of languageConfig.LANGUAGES) {
    const catalog = messages.forLanguage(language);
    const passed = catalog.logText("tooling.quality.step_passed", "build:compile");
    const failed = catalog.logText("tooling.quality.step_failed", "build:compile", "fixture.log");
    const deferred = catalog.logText("tooling.quality.step_deferred", "build:compile", "0001", "fixture");

    renderer.line(passed, false);
    renderer.line(`${ansi.success}${failed}${ansi.reset}`, false);
    renderer.line(deferred, false);
    assert.deepEqual(lines.splice(0), [`${ansi.success}${passed}${ansi.reset}\n`, `${ansi.failure}${failed}${ansi.reset}\n`, `${ansi.warning}${deferred}${ansi.reset}\n`]);
  }

  const warning = "npm warn fixture";
  const error = "npm error fixture";
  renderer.line(warning, true);
  renderer.line(error, false);
  assert.deepEqual(lines, [`${ansi.warning}${warning}${ansi.reset}\n`, `${ansi.failure}${error}${ansi.reset}\n`]);
  assert.equal(terminalColors({}, true), true);
  assert.equal(terminalColors({}, false), false);
  assert.equal(terminalColors({ [colorEnvironment.disable]: "" }, true), false);
  assert.equal(terminalColors({ [colorEnvironment.force]: "1" }, false), true);
  assert.equal(terminalColors({ [colorEnvironment.force]: "0" }, true), false);
});

function runFixture(language, forceColor, failure = "") {
  const env = { ...process.env };
  delete env[TERMINAL_SESSION.environment];
  delete env[colorEnvironment.disable];
  env[colorEnvironment.force] = forceColor ? "1" : "0";

  const fixture = require.resolve("../fixtures/terminal/command.fixture.mjs");
  const result = spawnSync(process.execPath, [fixture, language, failure], { cwd: PROJECT_ROOT, env, encoding: "utf8" });
  assert.ifError(result.error);
  return result;
}

test(messages.logText("test.terminal.session"), () => {
  const manifest = readJson(MANIFEST_PATH);
  const step = "build:compile";

  for (const language of languageConfig.LANGUAGES) {
    const catalog = messages.forLanguage(language);
    const header = catalog.logText("tooling.command.header", manifest.name, manifest.version, step, manifest.scripts[step]);
    const passed = catalog.logText("tooling.quality.step_passed", step);
    const launch = catalog.logText("tooling.dev.launch", PRODUCT_NAME);
    const success = runFixture(language, false);

    assert.equal(success.status, 0);
    assert.equal(success.stdout, `${header}\n\n${passed}\n\n${launch}\n`);
    assert.equal(success.stderr, "");

    const color = runFixture(language, true);
    assert.equal(color.status, 0);
    assert.equal(color.stdout, `${header}\n\n${ansi.success}${passed}${ansi.reset}\n\n${launch}\n`);

    const failure = "fixture.log";
    const failed = runFixture(language, true, failure);
    assert.equal(failed.status, 7);
    assert.equal(failed.stdout.trim(), `${ansi.failure}${catalog.logText("tooling.quality.step_failed", step, failure)}${ansi.reset}`);
    assert.equal(failed.stderr.trim(), `${ansi.failure}${catalog.errorText("tooling.invalid", failure)}${ansi.reset}`);
  }
});
