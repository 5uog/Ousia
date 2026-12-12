/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { displayProjectPath } from "../../tooling/shared/repository/filesystem/paths.mjs";
import { createRequire } from "node:module";
import { createTerminalRenderer } from "../../tooling/shared/terminal/render.mjs";
import { createPathPrefixProjection } from "../../tooling/shared/terminal/paths.mjs";
import { terminalColors, terminalChildEnvironment } from "../../tooling/shared/terminal/colors.mjs";
import { TERMINAL_OUTPUT, TERMINAL_SESSION } from "../../tooling/shared/terminal/config/presentation.mjs";
import { MANIFEST_PATH, PROJECT_ROOT } from "../../tooling/shared/repository/config/paths.mjs";
import { PRODUCT_NAME } from "../../tooling/shared/repository/config/manifest.mjs";
import { readJson } from "../../tooling/shared/repository/metadata/manifest.mjs";
import languageConfig from "../../tooling/shared/messages/config/language.cjs";
import messages from "../../tooling/shared/messages/catalog.cjs";
import { ansi, plain, colored, nativeColor, externalColors } from "./fixtures/terminal-protocol.fixture.mjs";
import { terminalCases as testData } from "./fixtures/terminal.fixture.mjs";

const require = createRequire(import.meta.url);
const { colorEnvironment } = TERMINAL_OUTPUT;

function rendered(colors = plain) {
  const lines = [];
  const renderer = createTerminalRenderer((text) => lines.push(text), (text) => lines.push(text), colors);
  return { lines, renderer, stdout: renderer.stream(testData.setup.stream), stderr: renderer.stream(testData.setup.streamEnabled) };
}

test(messages.logText("test.terminal.spacing"), () => {
  const samples = testData.terminalSpacing;
  const { lines, stdout, stderr } = rendered();
  const first = messages.forLanguage(samples.forLanguage).logText("tooling.quality.step_passed", samples.qualityStepName);
  const second = messages.forLanguage(samples.forLanguageEn).logText("tooling.dev.launch", PRODUCT_NAME);
  const bytes = Buffer.from(`\r\n\r\n${first}\r`);

  for (const byte of bytes) stdout.write(Buffer.from([byte]));
  stdout.write(Buffer.from(samples.from));
  stderr.write(Buffer.from(`${ansi.reset}\n`));
  stdout.write(Buffer.from(`${second}\n\n\n`));
  stdout.end();
  stderr.end();

  assert.equal(lines.join(samples.join), `${first}\n\n${second}\n`);
});

test(messages.logText("test.terminal.colors"), () => {
  const samples = testData.terminalColors;
  const { lines, renderer } = rendered(colored);

  for (const language of languageConfig.LANGUAGES) {
    const catalog = messages.forLanguage(language);
    const passed = catalog.logText("tooling.quality.step_passed", samples.qualityStepName);
    const failed = catalog.logText("tooling.quality.step_failed", samples.qualityStepName, samples.failureLogFilename);
    const deferred = catalog.logText("tooling.quality.step_deferred", samples.qualityStepName, samples.deferredStageId, samples.missingRequirement);

    renderer.line(passed, samples.stdoutLine);
    renderer.line(`${ansi.success}${failed}${ansi.reset}`, samples.stdoutLine);
    renderer.line(deferred, samples.stdoutLine);
    assert.deepEqual(lines.splice(samples.splice), [`${ansi.success}${passed}${ansi.reset}\n`, `${ansi.failure}${failed}${ansi.reset}\n`, `${ansi.warning}${deferred}${ansi.reset}\n`]);
  }

  const warning = samples.warning;
  const error = samples.error;
  renderer.line(warning, samples.stderrLine);
  renderer.line(error, samples.stdoutLine);
  assert.deepEqual(lines, [`${ansi.warning}${warning}${ansi.reset}\n`, `${ansi.failure}${error}${ansi.reset}\n`]);
  assert.equal(terminalColors(samples.terminalColors(), samples.interactiveStream), true);
  assert.equal(terminalColors(samples.terminalColors(), samples.nonInteractiveStream), false);
  assert.equal(terminalColors({ [colorEnvironment.disable]: samples.colorEnvironmentDisable }, samples.interactiveStream), false);
  assert.equal(terminalColors({ [colorEnvironment.force]: samples.colorEnvironmentForce }, samples.nonInteractiveStream), true);
  assert.equal(terminalColors({ [colorEnvironment.force]: samples.forcedColorDisabled }, samples.interactiveStream), false);
});

function runFixture(language, forceColor, failure = "", mode = "") {
  const env = { ...process.env };
  delete env[TERMINAL_SESSION.environment];
  delete env[colorEnvironment.disable];
  env[colorEnvironment.force] = forceColor ? testData.setup.sample : testData.setup.disableColorEnvironmentValue;

  const fixture = require.resolve("./fixtures/terminal-command.fixture.mjs");
  const result = spawnSync(process.execPath, [fixture, language, failure, mode], { cwd: PROJECT_ROOT, env, encoding: "utf8" });
  assert.ifError(result.error);
  return result;
}

test(messages.logText("test.terminal.session"), () => {
  const samples = testData.terminalSession;
  const manifest = readJson(MANIFEST_PATH);
  const step = samples.step;

  for (const language of languageConfig.LANGUAGES) {
    const catalog = messages.forLanguage(language);
    const header = catalog.logText("tooling.command.header", manifest.name, manifest.version, step, manifest.scripts[step]);
    const passed = catalog.logText("tooling.quality.step_passed", step);
    const launch = catalog.logText("tooling.dev.launch", PRODUCT_NAME);
    const success = runFixture(language, samples.forcePlainOutput);

    assert.equal(success.status, 0);
    assert.equal(success.stdout, `${header}\n\n${passed}\n\n${launch}\n`);
    assert.equal(success.stderr, samples.expectedStderr);

    const color = runFixture(language, samples.forceColoredOutput);
    assert.equal(color.status, 0);
    assert.equal(color.stdout, `${header}\n\n${ansi.success}${passed}${ansi.reset}\n\n${ansi.information}${launch}${ansi.reset}\n`);

    const failure = samples.failure;
    const failed = runFixture(language, samples.forceColoredOutput, failure);
    assert.equal(failed.status, samples.expectedStatus);
    assert.equal(failed.stdout.trim(), `${ansi.failure}${catalog.logText("tooling.quality.step_failed", step, failure)}${ansi.reset}`);
    assert.equal(failed.stderr.trim(), `${ansi.failure}${catalog.errorText("tooling.invalid", failure)}${ansi.reset}`);
  }
});

test(messages.logText("test.terminal.native_colors"), () => {
  const samples = testData.terminalNativeColors;
  const { lines, stdout } = rendered(colored);
  const original = samples.original;
  const bytes = Buffer.from(`${original}\n\n\n${nativeColor.expected}\n`);

  for (const byte of bytes) stdout.write(Buffer.from([byte]));
  stdout.end();
  assert.equal(lines.join(samples.join), `${original}\n\n${nativeColor.expected}\n`);

  const visible = runFixture(samples.runFixture, samples.forceColoredOutput, samples.noFailureLog, nativeColor.argument);
  assert.equal(visible.status, 0);
  assert.equal(visible.stdout, `${nativeColor.expected}\n${nativeColor.text}\n`);
  assert.equal(visible.stderr, samples.expectedStderr);

  const redirected = runFixture(samples.runFixture, samples.forcePlainOutput, samples.noFailureLog, nativeColor.argument);
  assert.equal(redirected.status, 0);
  assert.equal(redirected.stdout, `${nativeColor.text}\n${nativeColor.text}\n`);
  assert.equal(redirected.stderr, samples.expectedStderr);

  const inherited = terminalChildEnvironment({ [colorEnvironment.npm]: samples.colorEnvironmentNpm }, samples.enableChildColors, samples.trueColorDepth);
  assert.equal(inherited[colorEnvironment.force], samples.expectedValue);
  assert.equal(inherited[colorEnvironment.npm], samples.expectedValueAlways);
  assert.equal(inherited[colorEnvironment.cargo], samples.expectedValueAlways);
  assert.equal(terminalChildEnvironment({ [colorEnvironment.cargo]: samples.colorEnvironmentCargo }, samples.enableChildColors)[colorEnvironment.cargo], samples.expectedValueNever);
  const disabled = terminalChildEnvironment({ [colorEnvironment.force]: samples.colorEnvironmentForce }, samples.disableChildColors);
  assert.equal(disabled[colorEnvironment.force], undefined);
  assert.equal(disabled[colorEnvironment.disable], samples.expectedNoColorFlag);
  assert.equal(disabled[colorEnvironment.npm], samples.expectedValueFalse);
  assert.equal(disabled[colorEnvironment.cargo], samples.expectedValueNever);
  assert.equal(terminalChildEnvironment({ [colorEnvironment.force]: samples.forcedColorDepth }, samples.enableChildColors)[colorEnvironment.force], samples.expectedForcedColorDepth);
  assert.equal(terminalChildEnvironment({ [colorEnvironment.disable]: samples.colorEnvironmentDisable, [colorEnvironment.force]: samples.forcedColorDepth }, samples.disableChildColors)[colorEnvironment.force], undefined);
});

test(messages.logText("test.terminal.semantic_colors"), () => {
  const samples = testData.terminalSemanticColors;
  const { lines, renderer } = rendered(colored);

  for (const language of languageConfig.LANGUAGES) {
    const catalog = messages.forLanguage(language);
    const signed = catalog.logText("tooling.build.update_signed", samples.signedManifestPath);
    const unsigned = catalog.logText("tooling.build.update_unsigned");
    const report = catalog.logText("tooling.quality.report", samples.summaryLogPath);
    const launch = catalog.logText("tooling.dev.launch", PRODUCT_NAME);

    renderer.line(signed, samples.stdoutLine);
    renderer.line(unsigned, samples.stderrLine);
    renderer.line(report, samples.stdoutLine);
    renderer.line(launch, samples.stdoutLine);
    assert.deepEqual(lines.splice(samples.splice), [`${ansi.success}${signed}${ansi.reset}\n`, `${ansi.warning}${unsigned}${ansi.reset}\n`, `${ansi.information}${report}${ansi.reset}\n`, `${ansi.information}${launch}${ansi.reset}\n`]);
  }

  for (const [text, status] of externalColors) {
    renderer.line(text, samples.stdoutLine);
    renderer.line(text, samples.stderrLine);
    const expected = status ? `${ansi[status]}${text}${ansi.reset}\n` : `${text}\n`;
    assert.deepEqual(lines.splice(samples.splice), [expected, expected]);
  }
});

test(messages.logText("test.terminal.project_paths"), () => {
  const samples = testData.terminalProjectPaths;
  for (const path of samples.pathCases()) {
    assert.equal(displayProjectPath(join(PROJECT_ROOT, path)), path);
    assert.equal(displayProjectPath(path), path);
  }

  assert.equal(displayProjectPath(PROJECT_ROOT), samples.expectedDisplayProjectPath);
  const outside = resolve(PROJECT_ROOT, samples.parentDirectory, samples.externalDirectory, samples.externalFilename);
  assert.equal(displayProjectPath(outside), outside);
  assert.equal(displayProjectPath(samples.displayProjectPath), outside);
});

test(messages.logText("test.terminal.project_path_streams"), () => {
  const samples = testData.terminalProjectPathStreams;
  const paths = createPathPrefixProjection(PROJECT_ROOT);
  const lines = [];
  const renderer = createTerminalRenderer((text) => lines.push(text), (text) => lines.push(text), colored, paths);
  const stdout = renderer.stream(samples.stream);
  const stderr = renderer.stream(samples.streamEnabled);
  const source = join(PROJECT_ROOT, samples.sourceDirectory, samples.userInterfaceDirectory, samples.shellDirectory, samples.applicationFilename);
  const relative = join(samples.join, samples.uiDirectory, samples.relativeShellDirectory, samples.relativeApplicationFilename);
  const external = resolve(PROJECT_ROOT, samples.parentDirectory, samples.externalDirectory, samples.externalFilename);
  const sibling = `${resolve(PROJECT_ROOT)}-other${sep}file.ts`;
  const url = `https://example.invalid/${source.split(sep).join(samples.joinSample)}`;
  const split = Math.floor(PROJECT_ROOT.length / 2);
  const native = `${ansi.success}${source.slice(samples.slice, split)}${ansi.reset}${source.slice(split)}`;
  const uri = pathToFileURL(source).href;
  const traversal = `${PROJECT_ROOT}src${sep}..${sep}..${sep}outside.txt`;
  const encoded = pathToFileURL(join(PROJECT_ROOT, samples.filenameWithSpaces)).href;
  const bytes = Buffer.from(`${native}:4:2\n${uri}:4:2\n${external}\n${sibling}\n${url}\n${traversal}\n${encoded}\n`);

  for (const byte of bytes) stdout.write(Buffer.from([byte]));
  stdout.end();
  stderr.write(Buffer.from(`${join(PROJECT_ROOT, samples.readmeFilename)}\n`));
  stderr.end();

  assert.deepEqual(lines, [`${ansi.success}${ansi.reset}${relative}:4:2\n`, samples.expectedLines, `${external}\n`, `${sibling}\n`, `${url}\n`, `${traversal}\n`, `${encoded}\n`, samples.expectedRelativeReadmeLine]);

  const redirected = runFixture(samples.runFixture, samples.forcePlainOutput, source);
  assert.equal(redirected.status, samples.expectedStatus);
  assert.ok(redirected.stdout.includes(source));
  assert.ok(redirected.stderr.includes(source));
});
