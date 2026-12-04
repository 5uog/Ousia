/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { PROJECT_ROOT } from "../tooling/repository/config/paths.mjs";
import { QUALITY_LOG_PATH, QUALITY_REPORT } from "../tooling/quality/config/paths.mjs";
import { STAGES, STAGE_NUMBER_WIDTH } from "../tooling/repository/config/stage.mjs";
import { GATES } from "../tooling/quality/config/gates.mjs";
import languageConfig from "../tooling/messages/config/language.cjs";

const runner = "tooling/quality/scripts/run.mjs";
const commandFile = "tooling/repository/config/commands.json";
const dependencyCheck = "tooling/repository/scripts/check-dependencies.mjs";

const outputMarker = "quality-fixture-stdout";
const errorMarker = "quality-fixture-stderr";

const failedStep = "lint:js";
const formatSteps = GATES.format;
const fixtureSteps = GATES.ci.filter(({ name }) => ["format:line-endings:check", failedStep, "test:calculation", "security:audit"].includes(name));

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), "ousia-quality-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  for (const path of ["tooling/repository/config", "tooling/repository/src", "tooling/quality/config", "tooling/quality/src/runner.mjs", runner, "tooling/messages", "tooling/build/config/paths.mjs", "tooling/build/config/data/renderer.json", "src/config/app/data", "src/config/storage/data/paths.json", "src/config/runtime/data/layout.json", "package.json"]) {
    const destination = join(directory, path);
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(join(PROJECT_ROOT, path), destination, { recursive: true });
  }

  function write(path, content) {
    const file = join(directory, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }

  for (const { target } of [...fixtureSteps, ...formatSteps]) {
    if (target) {
      if (target.endsWith(".mjs") || target.endsWith(".tsx") || target.endsWith(".toml") || target.endsWith(".json")) write(target, "");
      else mkdirSync(join(directory, target), { recursive: true });
    }
  }

  const manifest = JSON.parse(readFileSync(join(PROJECT_ROOT, "package.json"), "utf8"));
  write("node_modules/eslint/package.json", JSON.stringify({ version: manifest.devDependencies.eslint, bin: "fixture.mjs" }));
  write("node_modules/eslint/fixture.mjs", `import { writeSync } from "node:fs"; writeSync(1, ${JSON.stringify(outputMarker)} + "x".repeat(2 * 1024 * 1024)); writeSync(2, ${JSON.stringify(errorMarker)}); process.exitCode = 7;`);

  write("fixture.mjs", `import { writeSync } from "node:fs"; writeSync(1, ${JSON.stringify(outputMarker)} + " " + process.argv.slice(2).join(" "));`);
  write(dependencyCheck, `import { writeSync } from "node:fs"; writeSync(2, ${JSON.stringify(errorMarker)}); process.exitCode = 9;`);

  const commands = {};
  const gates = { ci: fixtureSteps, format: formatSteps, "deps:check": GATES["deps:check"] };

  for (const step of [...fixtureSteps, ...formatSteps]) {
    commands[step.name] = [
      ["node", "fixture.mjs", step.name]
    ];
    gates[step.name] = [step];
  }

  write("tooling/quality/config/gates.mjs", `export const GATES = ${JSON.stringify(gates)};\n`);

  commands[failedStep] = [
    ["cli", "eslint"]
  ];

  commands["format:line-endings:check"] = [
    ["node", dependencyCheck],
    ["script", "fixture-alias"]
  ];
  commands["fixture-alias"] = [
    ["node", "fixture.mjs", "nested"]
  ];

  commands["security:audit"] = [
    ["npm", "audit"]
  ];
  commands["deps:check"] = [
    ["node", dependencyCheck]
  ];

  write(commandFile, JSON.stringify(commands));

  const environment = { ...process.env, npm_execpath: join(directory, "fixture.mjs"), [languageConfig.LANGUAGE_ENVIRONMENT]: "en" };

  function run(args) {
    const result = spawnSync(process.execPath, [runner, ...args], { cwd: directory, env: environment, encoding: "utf8" });

    assert.ifError(result.error);

    const hidden = args[0] === "format" ? errorMarker : `${outputMarker}|${errorMarker}`;
    assert.doesNotMatch(result.stdout + result.stderr, new RegExp(`${hidden}|Error:|\\n\\s+at `));

    const root = join(directory, QUALITY_LOG_PATH);
    const entries = readdirSync(root).sort();
    const latest = join(root, entries.at(-1));

    return { result, latest };
  }

  return { directory, write, commands, run };
}

test("quality execution captures both streams and preserves every configured gate", (t) => {
  const { run, directory, commands, write } = fixture(t);

  const { result, latest } = run(["ci"]);
  assert.equal(result.status, 1);

  const report = JSON.parse(readFileSync(join(latest, QUALITY_REPORT.summary), "utf8"));
  assert.equal(report.complete, true);
  assert.equal(GATES.ci, GATES.check);
  assert.equal(report.total, fixtureSteps.length);
  assert.equal(report.passed, report.total - 1);
  assert.equal(report.failed, 1);
  assert.deepEqual(report.results.map(({ name }) => name), fixtureSteps.map(({ name }) => name));

  const failed = report.results.find(({ name }) => name === failedStep);
  assert.equal(failed.exitCode, 7);

  const log = readFileSync(failed.log, "utf8");
  assert.ok(log.includes(outputMarker) && log.includes(errorMarker));
  assert.ok(log.length > 2 * 1024 * 1024);

  const nested = readFileSync(join(latest, "format-line-endings-check.log"), "utf8");
  assert.ok(nested.includes("nested") && !nested.includes(dependencyCheck));
  assert.ok(readFileSync(join(latest, "security-audit.log"), "utf8").includes("audit"));

  commands[failedStep] = [
    ["node", "fixture.mjs"]
  ];
  write(commandFile, JSON.stringify(commands));
  assert.equal(run(["ci"]).result.status, 0);

  rmSync(join(directory, "test/calculation.test.mjs"));
  const missing = run(["test:calculation"]);
  assert.equal(missing.result.status, 1);
  assert.ok(readFileSync(join(missing.latest, "test-calculation.log"), "utf8").includes("test/calculation.test.mjs"));

  write("tooling/repository/config/stage.mjs", `export const STAGES = ${JSON.stringify(STAGES)};\nexport const STAGE_NUMBER_WIDTH = ${STAGE_NUMBER_WIDTH};\nexport const CURRENT_STAGE = ${STAGES.jobs - 1};\n`);
  const deferred = run(["test:calculation"]);
  const deferredReport = JSON.parse(readFileSync(join(deferred.latest, QUALITY_REPORT.summary), "utf8"));

  assert.equal(deferred.result.status, 0);
  assert.equal(deferredReport.deferred, 1);
  assert.equal(deferredReport.passed, 0);
});

test("standalone diagnostics and runner initialization failures remain in files", (t) => {
  const { run, write } = fixture(t);

  const direct = run([failedStep]);
  assert.equal(direct.result.status, 7);

  const missing = run(["deps:check"]);
  assert.equal(missing.result.status, 9);

  const invalid = run(["ci", "--lang", "invalid"]);
  assert.equal(invalid.result.status, 1);
  assert.match(readFileSync(join(invalid.latest, QUALITY_REPORT.initializationLog), "utf8"), /invalid/u);

  write(commandFile, "{");
  const broken = run(["ci"]);
  assert.equal(broken.result.status, 1);
  assert.match(readFileSync(join(broken.latest, QUALITY_REPORT.initializationLog), "utf8"), /SyntaxError/u);
});

test("format executes all six formatters in order and records incomplete runs", (t) => {
  const { run, write, commands } = fixture(t);
  const names = ["deps:check", "format:line-endings", "format:prettier", "format:json", "format:js", "format:css", "format:rust"];

  assert.deepEqual(formatSteps.map(({ name }) => name), names);

  write(dependencyCheck, "process.exitCode = 0;");
  const success = run(["format"]);
  const report = JSON.parse(readFileSync(join(success.latest, QUALITY_REPORT.summary), "utf8"));

  assert.equal(success.result.status, 0);
  assert.equal(report.complete, true);
  assert.equal(report.passed, names.length);
  assert.deepEqual(report.results.map(({ name }) => name), names);
  assert.deepEqual(report.remaining, []);

  for (const name of names) assert.ok(success.result.stdout.includes(` ${name}\n> `));
  for (const name of names.slice(1)) assert.ok(success.result.stdout.includes(`${outputMarker} ${name}`));
  for (const entry of report.results.slice(1)) assert.ok(readFileSync(entry.log, "utf8").includes(outputMarker));

  commands["format:json"] = [
    ["cli", "eslint"]
  ];
  write(commandFile, JSON.stringify(commands));

  const failure = run(["format"]);
  const incomplete = JSON.parse(readFileSync(join(failure.latest, QUALITY_REPORT.summary), "utf8"));

  assert.equal(failure.result.status, 1);
  assert.equal(incomplete.complete, false);
  assert.equal(incomplete.failed, 1);
  assert.deepEqual(incomplete.remaining, names.slice(4));
  assert.equal(incomplete.results.at(-1).exitCode, 7);
  assert.ok(readFileSync(incomplete.results.at(-1).log, "utf8").includes(errorMarker));
  assert.ok(!failure.result.stdout.includes(`${outputMarker}x`));
});
