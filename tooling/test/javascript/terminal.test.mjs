/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { displayProjectPath } from "../../repository/src/filesystem/paths.mjs";
import { createRequire } from "node:module";
import { createTerminalRenderer } from "../../terminal/src/render.mjs";
import { createPathPrefixProjection } from "../../terminal/src/paths.mjs";
import { terminalColors, terminalChildEnvironment } from "../../terminal/src/colors.mjs";
import { TERMINAL_OUTPUT, TERMINAL_SESSION } from "../../terminal/config/presentation.mjs";
import { MANIFEST_PATH, PROJECT_ROOT } from "../../repository/config/paths.mjs";
import { PRODUCT_NAME } from "../../repository/config/manifest.mjs";
import { readJson } from "../../repository/src/metadata/manifest.mjs";
import languageConfig from "../../messages/config/language.cjs";
import messages from "../../messages/src/catalog.cjs";
import { ansi, plain, colored, nativeColor, externalColors } from "./fixtures/config/terminal.fixture.mjs";

const require = createRequire(import.meta.url);
const { colorEnvironment } = TERMINAL_OUTPUT;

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

function runFixture(language, forceColor, failure = "", mode = "") {
  const env = { ...process.env };
  delete env[TERMINAL_SESSION.environment];
  delete env[colorEnvironment.disable];
  env[colorEnvironment.force] = forceColor ? "1" : "0";

  const fixture = require.resolve("./fixtures/terminal-command.fixture.mjs");
  const result = spawnSync(process.execPath, [fixture, language, failure, mode], { cwd: PROJECT_ROOT, env, encoding: "utf8" });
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
    assert.equal(color.stdout, `${header}\n\n${ansi.success}${passed}${ansi.reset}\n\n${ansi.information}${launch}${ansi.reset}\n`);

    const failure = "fixture.log";
    const failed = runFixture(language, true, failure);
    assert.equal(failed.status, 7);
    assert.equal(failed.stdout.trim(), `${ansi.failure}${catalog.logText("tooling.quality.step_failed", step, failure)}${ansi.reset}`);
    assert.equal(failed.stderr.trim(), `${ansi.failure}${catalog.errorText("tooling.invalid", failure)}${ansi.reset}`);
  }
});

test(messages.logText("test.terminal.native_colors"), () => {
  const { lines, stdout } = rendered(colored);
  const original = "\u001b[36m  • electron-builder\u001b[39m  \u001b[90mversion=\u001b[39m27.0.0-alpha.15";
  const bytes = Buffer.from(`${original}\n\n\n${nativeColor.expected}\n`);

  for (const byte of bytes) stdout.write(Buffer.from([byte]));
  stdout.end();
  assert.equal(lines.join(""), `${original}\n\n${nativeColor.expected}\n`);

  const visible = runFixture("en", true, "", nativeColor.argument);
  assert.equal(visible.status, 0);
  assert.equal(visible.stdout, `${nativeColor.expected}\n${nativeColor.text}\n`);
  assert.equal(visible.stderr, "");

  const redirected = runFixture("en", false, "", nativeColor.argument);
  assert.equal(redirected.status, 0);
  assert.equal(redirected.stdout, `${nativeColor.text}\n${nativeColor.text}\n`);
  assert.equal(redirected.stderr, "");

  const inherited = terminalChildEnvironment({ [colorEnvironment.npm]: "true" }, true, 24);
  assert.equal(inherited[colorEnvironment.force], "3");
  assert.equal(inherited[colorEnvironment.npm], "always");
  assert.equal(inherited[colorEnvironment.cargo], "always");
  assert.equal(terminalChildEnvironment({ [colorEnvironment.cargo]: "never" }, true)[colorEnvironment.cargo], "never");
  const disabled = terminalChildEnvironment({ [colorEnvironment.force]: "3" }, false);
  assert.equal(disabled[colorEnvironment.force], undefined);
  assert.equal(disabled[colorEnvironment.disable], "1");
  assert.equal(disabled[colorEnvironment.npm], "false");
  assert.equal(disabled[colorEnvironment.cargo], "never");
  assert.equal(terminalChildEnvironment({ [colorEnvironment.force]: "2" }, true)[colorEnvironment.force], "2");
  assert.equal(terminalChildEnvironment({ [colorEnvironment.disable]: "", [colorEnvironment.force]: "2" }, false)[colorEnvironment.force], undefined);
});

test(messages.logText("test.terminal.semantic_colors"), () => {
  const { lines, renderer } = rendered(colored);

  for (const language of languageConfig.LANGUAGES) {
    const catalog = messages.forLanguage(language);
    const signed = catalog.logText("tooling.build.update_signed", "dist/Ousia.exe.update.json");
    const unsigned = catalog.logText("tooling.build.update_unsigned");
    const report = catalog.logText("tooling.quality.report", "logs/summary.json");
    const launch = catalog.logText("tooling.dev.launch", PRODUCT_NAME);

    renderer.line(signed, false);
    renderer.line(unsigned, true);
    renderer.line(report, false);
    renderer.line(launch, false);
    assert.deepEqual(lines.splice(0), [`${ansi.success}${signed}${ansi.reset}\n`, `${ansi.warning}${unsigned}${ansi.reset}\n`, `${ansi.information}${report}${ansi.reset}\n`, `${ansi.information}${launch}${ansi.reset}\n`]);
  }

  for (const [text, status] of externalColors) {
    renderer.line(text, false);
    renderer.line(text, true);
    const expected = status ? `${ansi[status]}${text}${ansi.reset}\n` : `${text}\n`;
    assert.deepEqual(lines.splice(0), [expected, expected]);
  }
});

test(messages.logText("test.terminal.project_paths"), () => {
  for (const path of ["README.md", "src/ui/shell/app.tsx", "engine/Cargo.toml", "resources/assets", "docs/security/threat-model.md", "dist/Ousia.AppImage", "build-artifacts/distribution.json", "logs/summary.json", "tooling/exporter/output/Ousia_root_both.md"]) {
    assert.equal(displayProjectPath(join(PROJECT_ROOT, path)), path);
    assert.equal(displayProjectPath(path), path);
  }

  assert.equal(displayProjectPath(PROJECT_ROOT), ".");
  const outside = resolve(PROJECT_ROOT, "..", "external", "output.md");
  assert.equal(displayProjectPath(outside), outside);
  assert.equal(displayProjectPath("../external/output.md"), outside);
});

test(messages.logText("test.terminal.project_path_streams"), () => {
  const paths = createPathPrefixProjection(PROJECT_ROOT);
  const lines = [];
  const renderer = createTerminalRenderer((text) => lines.push(text), (text) => lines.push(text), colored, paths);
  const stdout = renderer.stream(false);
  const stderr = renderer.stream(true);
  const source = join(PROJECT_ROOT, "src", "ui", "shell", "app.tsx");
  const relative = join("src", "ui", "shell", "app.tsx");
  const external = resolve(PROJECT_ROOT, "..", "external", "file.ts");
  const sibling = `${resolve(PROJECT_ROOT)}-other${sep}file.ts`;
  const url = `https://example.invalid/${source.split(sep).join("/")}`;
  const split = Math.floor(PROJECT_ROOT.length / 2);
  const native = `${ansi.success}${source.slice(0, split)}${ansi.reset}${source.slice(split)}`;
  const uri = pathToFileURL(source).href;
  const traversal = `${PROJECT_ROOT}src${sep}..${sep}..${sep}outside.txt`;
  const encoded = pathToFileURL(join(PROJECT_ROOT, "file with spaces.txt")).href;
  const bytes = Buffer.from(`${native}:4:2\n${uri}:4:2\n${external}\n${sibling}\n${url}\n${traversal}\n${encoded}\n`);

  for (const byte of bytes) stdout.write(Buffer.from([byte]));
  stdout.end();
  stderr.write(Buffer.from(`${join(PROJECT_ROOT, "README.md")}\n`));
  stderr.end();

  assert.deepEqual(lines, [`${ansi.success}${ansi.reset}${relative}:4:2\n`, "src/ui/shell/app.tsx:4:2\n", `${external}\n`, `${sibling}\n`, `${url}\n`, `${traversal}\n`, `${encoded}\n`, "README.md\n"]);

  const redirected = runFixture("en", false, source);
  assert.equal(redirected.status, 7);
  assert.ok(redirected.stdout.includes(source));
  assert.ok(redirected.stderr.includes(source));
});
