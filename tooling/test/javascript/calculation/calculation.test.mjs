/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import messages from "../../../messages/src/catalog.cjs";
import { randomUUID, createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, copyFileSync, rmSync, renameSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { createRequire } from "node:module";
import { after, test } from "node:test";
import { setImmediate as immediate } from "node:timers/promises";
import { DatabaseSync } from "node:sqlite";
import ts from "typescript";
import { buildWorker, cargoCommand } from "../../../build/src/native/rust.mjs";
import { BUILD_PATHS } from "../../../build/config/paths.mjs";
import { requirePath } from "../../../repository/src/filesystem/paths.mjs";
import { run } from "../../../repository/src/execution/process.mjs";

const root = mkdtempSync(join(tmpdir(), "ousia-calculation-"));
after(() => rmSync(root, { recursive: true, force: true }));
const compiled = join(root, "compiled");

function emit(relative) {
  for (const entry of readdirSync(requirePath(relative), { withFileTypes: true })) {
    const path = `${relative}/${entry.name}`;
    if (entry.isDirectory()) emit(path);
    else if (/\.(?:ts|json)$/u.test(path)) {
      const output = join(compiled, path.replace(/\.ts$/u, ".js"));
      mkdirSync(dirname(output), { recursive: true });

      if (path.endsWith(".json")) copyFileSync(requirePath(path), output);
      else writeFileSync(output, ts.transpileModule(readFileSync(requirePath(path), "utf8"), {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true }
      }).outputText);
    }
  }
}

for (const owner of ["config", "storage", "runtime", "jobs"]) emit(`src/${owner}`);
copyFileSync(requirePath("package.json"), join(compiled, "package.json"));

const require = createRequire(import.meta.url);
const load = (path) => require(join(compiled, "src", path));

const { openStorage } = load("storage/entry.js");
const { createJobs } = load("jobs/entry.js");
const { createRuntime } = load("runtime/entry.js");
const { decodeEvent, encodeRequest } = load("runtime/protocol.js");

const { ApplicationFailure } = load("config/shared/messages/failure.js");
const { JOB_ARTIFACT } = load("config/jobs/contract.js");
const { WORKER } = load("config/runtime/contract.js");
const queries = load("config/storage/data/queries.json");
const migrations = load("config/storage/data/migrations.json");
const { SETTING_KEYS, STORAGE_PATHS } = load("config/storage/paths.js");

const fresh = () => mkdtempSync(join(root, "state-"));

const input = { kind: "add", currency: "JPY", amount: "1.2", otherCurrency: "JPY", otherAmount: "0.3" };
const result = { kind: "money", currency: "JPY", amount: "1.5" };

const digest = (value) => createHash("sha256").update(value).digest("hex");
const identity = digest("fixture");

function manifest(storage) {
  return {
    schema: JOB_ARTIFACT.schema,
    jobId: randomUUID(),
    createdAt: new Date().toISOString(),
    input,
    outputRoot: storage.fileRoot(),
    engineSha256: identity,
    protocolVersion: WORKER.protocolVersion,
    resources: { processes: 1 }
  };
}

test(messages.logText("test.calculation.migration"), () => {
  const directory = fresh();
  const db = new DatabaseSync(join(directory, STORAGE_PATHS.database));

  db.exec(queries.initialize);
  db.exec(migrations.history);

  for (const migration of migrations.migrations.slice(0, 2)) {
    for (const sql of migration.statements) db.exec(sql);

    db.prepare(queries.recordMigration).run(migration.version, digest(JSON.stringify(migration)), new Date().toISOString());
  }

  db.prepare(queries.writeSetting).run("probe", JSON.stringify({ retained: true }), new Date().toISOString());
  db.close();

  let storage = openStorage(directory);
  assert.deepEqual(storage.settings.read("probe"), { retained: true });
  const store = storage.jobs;
  const queued = store.insert(manifest(storage));

  assert.throws(() => store.commitResult(queued.id, result));
  assert.throws(() => storage.relocate(fresh()));

  const interrupted = store.insert(manifest(storage));
  store.begin(interrupted.id, randomUUID());
  const cancelled = store.insert(manifest(storage));

  store.begin(cancelled.id, randomUUID());
  store.transition(cancelled.id, "running", "cancel_requested");

  const recovered = store.insert(manifest(storage));
  store.begin(recovered.id, randomUUID());
  storage.files.commit({ kind: JOB_ARTIFACT.kind, origin: recovered.id, data: Buffer.from(JSON.stringify({ manifest: recovered.manifest, result })) });

  const completed = store.insert(manifest(storage));
  store.begin(completed.id, randomUUID());
  store.progress(completed.id, { processed: 1, total: 1, stage: "calculation" });
  store.commitResult(completed.id, result);

  storage.close();
  storage = openStorage(directory);

  assert.equal(storage.jobs.get(queued.id).state, "queued");
  assert.equal(storage.jobs.get(interrupted.id).state, "failed");
  assert.equal(storage.jobs.get(cancelled.id).state, "cancelled");
  assert.equal(storage.jobs.get(recovered.id).state, "completed");
  assert.deepEqual(storage.jobs.result(recovered.id).result, result);
  assert.deepEqual(storage.jobs.result(completed.id).result, result);

  storage.jobs.transition(queued.id, "queued", "cancelled");

  const old = storage.fileRoot();

  storage.relocate(fresh());

  assert.notEqual(storage.fileRoot(), old);
  assert.deepEqual(storage.jobs.result(completed.id).result, result);
  storage.close();
});

test(messages.logText("test.calculation.file-commit"), () => {
  const directory = fresh();
  let storage = openStorage(directory);
  const base = storage.fileRoot();
  storage.close();

  const db = new DatabaseSync(join(directory, STORAGE_PATHS.database));

  db.exec(queries.initialize);

  const bytes = Buffer.from("retained object");
  const ids = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];

  for (const [index, id] of ids.entries()) {
    const object = `${STORAGE_PATHS.objects}/${id}`;
    const temporary = `${STORAGE_PATHS.staging}/${id}`;
    const now = new Date().toISOString();

    writeFileSync(join(base, temporary), index === 3 ? Buffer.from("corrupt") : bytes);
    db.prepare(queries.insertFile).run(id, "fixture", object, bytes.length, digest(bytes), "fixture", now);
    db.prepare(queries.insertPending).run(id, temporary, now);
    if (index === 1 || index === 2) renameSync(join(base, temporary), join(base, object));

    if (index === 2) {
      db.prepare(queries.moveFile).run(id);
      db.prepare(queries.movePending).run(now, id);
    }
  }

  db.close();
  storage = openStorage(directory);
  for (const id of ids.slice(0, 3)) assert.deepEqual(storage.files.read(id), bytes);

  assert.throws(() => storage.files.get(ids[3]));
  assert.equal(existsSync(join(base, STORAGE_PATHS.staging, ids[3])), false);
  storage.close();
});

test(messages.logText("test.calculation.queue-cancel"), async () => {
  const storage = openStorage(fresh());
  const controls = [];
  const errors = [];

  const runtime = {
    identity: () => identity,
    execute(id) {
      let resolve, reject;
      const promise = new Promise((yes, no) => {
        resolve = yes;
        reject = no;
      });
      const control = { id, resolve, reject, cancelled: false };

      controls.push(control);

      return {
        requestId: id,
        promise,
        cancel() {
          control.cancelled = true;
        }
      };
    },
    async close() {}
  };

  const operations = [];
  const jobs = createJobs(storage, runtime, () => {}, (id) => errors.push(id), (message) => operations.push(message.id));
  const a = jobs.submit(input);
  const b = jobs.submit(input);
  const c = jobs.submit(input);
  await immediate();
  assert.equal(controls.length, 1);
  assert.notEqual(controls[0].id, a.id);
  jobs.cancel(a.id);
  assert.equal(controls[0].cancelled, true);
  controls[0].resolve(result);
  await immediate();
  assert.equal(storage.jobs.get(a.id).state, "cancelled");
  assert.throws(() => jobs.result(a.id));
  controls[1].reject(new ApplicationFailure({ id: "error.runtime.process" }));
  await immediate();
  assert.equal(storage.jobs.get(b.id).state, "failed");
  controls[2].resolve(result);
  await immediate();
  assert.equal(storage.jobs.get(c.id).state, "completed");
  assert.deepEqual(jobs.result(c.id).result, result);
  assert.deepEqual(errors, ["error.runtime.process"]);
  assert.deepEqual(operations, ["log.job.submitted", "log.job.submitted", "log.job.submitted", "log.job.cancelled", "log.job.completed"]);
  await jobs.close();
  storage.close();
});

test(messages.logText("test.calculation.protocol"), () => {
  const id = randomUUID();
  assert.equal(JSON.parse(encodeRequest(id, input))[1], id);
  assert.throws(() => decodeEvent("{", id, input));
  assert.throws(() => decodeEvent(JSON.stringify([WORKER.protocolVersion, randomUUID(), "result", "money", "JPY", "1.5"]), id, input));
  assert.throws(() => decodeEvent(JSON.stringify(["999", id, "result", "money", "JPY", "1.5"]), id, input));
  assert.throws(() => decodeEvent(JSON.stringify([WORKER.protocolVersion, id, "result", "money", "USD", "1.5"]), id, input));
  assert.deepEqual(decodeEvent(JSON.stringify([WORKER.protocolVersion, id, "result", "money", "JPY", "1.5"]), id, input), { kind: "result", value: result });
});

const projection = { kind: "projection", currency: "JPY", initial: "10000", contribution: "1000", monthlyRate: "1", months: 2, scale: 0 };
const projectionResult = {
  kind: "projection",
  currency: "JPY",
  contributed: "12000",
  gain: "211",
  points: [
    { month: 0, amount: "10000" },
    { month: 2, amount: "12211" }
  ]
};

test(messages.logText("test.calculation.projection"), () => {
  const id = randomUUID();
  const { isCalculationInput } = load("config/runtime/validation.js");
  assert.equal(isCalculationInput(projection), true);

  for (const invalid of [
    { ...projection, months: 1201 },
    { ...projection, months: 0 },
    { ...projection, monthlyRate: "-100.0000000000000001" },
    { ...projection, initial: "1.1" },
    { ...projection, contribution: "-1" }
  ]) assert.equal(isCalculationInput(invalid), false);

  assert.equal(isCalculationInput({ ...projection, months: 1200, monthlyRate: "-100" }), true);
  assert.deepEqual(JSON.parse(encodeRequest(id, projection)), [WORKER.protocolVersion, id, "projection", "JPY", "10000", "1000", "1", "2", "0"]);
  const frame = [WORKER.protocolVersion, id, "result", "projection", "JPY", "12000", "211", "0", "10000", "2", "12211"];
  assert.deepEqual(decodeEvent(JSON.stringify(frame), id, projection), { kind: "result", value: projectionResult });

  for (const [index, replacement] of [
    [4, "USD"],
    [5, "12001"],
    [6, "212"],
    [7, "1"],
    [8, "9999"],
    [9, "3"],
    [10, "12210"]
  ]) {
    const corrupt = [...frame];
    corrupt[index] = replacement;
    assert.throws(() => decodeEvent(JSON.stringify(corrupt), id, projection));
  }

  assert.throws(() => decodeEvent(JSON.stringify([WORKER.protocolVersion, id, "progress", "1", "3", "calculation"]), id, projection));
  const directory = fresh();
  let storage = openStorage(directory);
  const job = storage.jobs.insert({ ...manifest(storage), input: projection });
  storage.jobs.begin(job.id, id);
  storage.jobs.progress(job.id, { processed: 2, total: 2, stage: "calculation" });
  assert.throws(() => storage.jobs.commitResult(job.id, { ...projectionResult, gain: "212" }));
  storage.jobs.commitResult(job.id, projectionResult);
  storage.close();
  storage = openStorage(directory);
  assert.deepEqual(storage.jobs.result(job.id).result, projectionResult);
  storage.close();
});

test(messages.logText("test.calculation.monthly"), () => {
  const id = randomUUID();
  const monthly = {
    ...projectionResult,
    points: [
      { month: 0, amount: "10000" },
      { month: 1, amount: "11100" },
      { month: 2, amount: "12211" }
    ]
  };
  const frame = [WORKER.protocolVersion, id, "result", "projection", "JPY", "12000", "211", "0", "10000", "1", "11100", "2", "12211"];

  assert.deepEqual(decodeEvent(JSON.stringify(frame), id, projection), { kind: "result", value: monthly });
  const invalid = [...frame];
  invalid[9] = "2";
  assert.throws(() => decodeEvent(JSON.stringify(invalid), id, projection));
  const directory = fresh();
  let storage = openStorage(directory);

  const jobs = [projectionResult, monthly].map((result) => {
    const job = storage.jobs.insert({ ...manifest(storage), input: projection });
    storage.jobs.begin(job.id, randomUUID());
    storage.jobs.progress(job.id, { processed: 2, total: 2, stage: "calculation" });
    storage.jobs.commitResult(job.id, result);
    return job.id;
  });

  storage.close();
  storage = openStorage(directory);
  assert.deepEqual(storage.jobs.result(jobs[0]).result, projectionResult);
  assert.deepEqual(storage.jobs.result(jobs[1]).result, monthly);
  storage.close();

  const long = { ...projection, initial: "0", contribution: "1", monthlyRate: "0", months: 1200 };
  const points = Array.from({ length: 1201 }, (_, month) => ({ month, amount: String(month) }));
  const longFrame = JSON.stringify([WORKER.protocolVersion, id, "result", "projection", "JPY", "1200", "0", ...points.flatMap(({ month, amount }) => [String(month), amount])]);
  assert.ok(Buffer.byteLength(longFrame) + 1 < WORKER.maxFrameBytes);
  assert.deepEqual(decodeEvent(longFrame, id, long).value.points, points);
});

test(messages.logText("test.calculation.job-delete"), () => {
  const directory = fresh();
  let storage = openStorage(directory);
  const job = storage.jobs.insert(manifest(storage));
  const retained = storage.jobs.insert(manifest(storage));
  assert.throws(() => storage.jobs.remove(retained.id));
  storage.jobs.begin(job.id, randomUUID());
  assert.throws(() => storage.jobs.remove(job.id));

  const completed = storage.jobs.commitResult(job.id, result);
  const artifact = storage.files.get(completed.artifact.id);
  const unrelated = storage.files.commit({ kind: "fixture", origin: job.id, data: Buffer.from("unrelated") });
  const file = join(storage.fileRoot(), artifact.relative_path);
  assert.equal(storage.jobs.remove(job.id), true);
  assert.equal(existsSync(file), false);
  assert.throws(() => storage.jobs.get(job.id));
  assert.throws(() => storage.jobs.result(job.id));
  assert.throws(() => storage.files.get(artifact.id));
  assert.equal(storage.jobs.get(retained.id).state, "queued");
  storage.jobs.transition(retained.id, "queued", "cancelled");
  assert.equal(storage.jobs.remove(retained.id), true);
  storage.close();
  storage = openStorage(directory);
  assert.deepEqual(storage.jobs.list(), []);
  assert.deepEqual(storage.files.read(unrelated.id), Buffer.from("unrelated"));
  storage.close();
});

test(messages.logText("test.calculation.delete-recovery"), () => {
  const directory = fresh();
  let storage = openStorage(directory);
  const job = storage.jobs.insert(manifest(storage));
  storage.jobs.begin(job.id, randomUUID());
  const completed = storage.jobs.commitResult(job.id, result);
  const id = completed.artifact.id;
  const path = storage.files.locate(id);

  storage.close();
  const db = new DatabaseSync(join(directory, STORAGE_PATHS.database));
  db.exec(queries.initialize);
  db.exec(queries.begin);
  db.prepare(queries.deleteJob).run(job.id);
  db.prepare(queries.insertFileDeletion).run(id);
  db.prepare(queries.deleteCatalogFile).run(id);
  db.exec(queries.commit);
  db.close();
  assert.equal(existsSync(path), true);
  storage = openStorage(directory);
  assert.equal(existsSync(path), false);
  assert.deepEqual(storage.jobs.list(), []);
  storage.close();
  storage = openStorage(directory);
  assert.deepEqual(storage.jobs.list(), []);
  storage.close();
});

test(messages.logText("test.calculation.appearance"), () => {
  const { appearanceMessages } = load("config/settings/appearance/appearance-log.js");
  const { SPLASH_DURATION } = load("config/settings/appearance/appearance.js");
  const { DEFAULT_APPEARANCE } = load("config/settings/appearance/defaults.js");
  const { DESKTOP_PLATFORMS } = load("config/app/desktop/platform.js");
  const previous = { ...DEFAULT_APPEARANCE, language: "ja", theme: "light", showTaskbar: true, showSplash: true, splashMinimumSeconds: SPLASH_DURATION.initial, playSplashGif: true };
  const value = { ...DEFAULT_APPEARANCE, language: "en", theme: "dark", showTaskbar: false, showSplash: false, splashMinimumSeconds: SPLASH_DURATION.initial + SPLASH_DURATION.step, playSplashGif: false };
  assert.deepEqual(appearanceMessages(previous, previous, DESKTOP_PLATFORMS.windows), []);
  assert.deepEqual(appearanceMessages(previous, value, DESKTOP_PLATFORMS.windows), [
    { id: "log.appearance.language.en" },
    { id: "log.appearance.theme.dark" },
    { id: "log.appearance.taskbar.disabled" },
    { id: "log.appearance.splash.disabled" },
    {
      id: "log.appearance.duration",
      params: { previous: previous.splashMinimumSeconds, current: value.splashMinimumSeconds }
    },
    { id: "log.appearance.gif.disabled" }
  ]);
  assert.deepEqual(appearanceMessages(previous, { ...previous, showTaskbar: false }, DESKTOP_PLATFORMS.mac), [
    { id: "log.appearance.dock.disabled" }
  ]);
  assert.deepEqual(appearanceMessages(previous, { ...previous, showTaskbar: false }, DESKTOP_PLATFORMS.linux), [
    { id: "log.appearance.minimized.disabled" }
  ]);
});

test(messages.logText("test.calculation.reset"), () => {
  const directory = fresh();
  let storage = openStorage(directory);
  const original = storage.fileRoot();
  const file = storage.files.commit({ kind: "fixture", origin: "reset", data: Buffer.from("registered") });
  storage.settings.writeWithFiles("probe", { retained: true }, new Map([
    ["fixture", file.id]
  ]));
  const queued = storage.jobs.insert(manifest(storage));
  assert.throws(() => storage.reset(), { message: "error.debug.reset.active" });
  assert.deepEqual(storage.settings.read("probe"), { retained: true });
  storage.jobs.transition(queued.id, "queued", "cancelled");
  const completed = storage.jobs.insert(manifest(storage));
  storage.jobs.begin(completed.id, randomUUID());
  storage.jobs.commitResult(completed.id, result);
  storage.relocate(fresh());

  const relocated = storage.fileRoot();
  const registered = join(relocated, file.relative_path);
  const historical = join(original, file.relative_path);
  const sentinel = join(relocated, "sentinel");
  writeFileSync(sentinel, "external");
  writeFileSync(registered, "corrupt");
  storage.reset();
  assert.equal(storage.settings.read(SETTING_KEYS.resetPending), true);
  assert.equal(storage.settings.read("probe"), undefined);
  assert.equal(storage.files.list().length, 0);
  assert.equal(storage.jobs.list().length, 0);
  assert.equal(existsSync(registered), true);
  storage.close();

  storage = openStorage(directory);
  assert.equal(storage.settings.read(SETTING_KEYS.resetPending), undefined);
  assert.equal(storage.fileRoot(), original);
  assert.equal(existsSync(registered), false);
  assert.equal(existsSync(historical), true);
  assert.equal(readFileSync(sentinel, "utf8"), "external");
  storage.close();

  storage = openStorage(directory);
  assert.equal(storage.fileRoot(), original);
  assert.equal(storage.files.list().length, 0);
  storage.close();
});

test(messages.logText("test.calculation.native-worker"), async () => {
  run(cargoCommand(), ["test", "--locked", "--workspace", "--manifest-path", requirePath(BUILD_PATHS.native)]);
  const runtime = createRuntime(buildWorker());
  const execute = (value) => runtime.execute(randomUUID(), value, runtime.identity(), () => {}).promise;
  try {
    assert.deepEqual(await execute(input), result);
    const progress = [];
    const calculated = await runtime.execute(randomUUID(), projection, runtime.identity(), (value) => progress.push(value)).promise;
    assert.deepEqual(calculated, {
      ...projectionResult,
      points: [
        { month: 0, amount: "10000" },
        { month: 1, amount: "11100" },
        { month: 2, amount: "12211" }
      ]
    });
    assert.deepEqual(progress.map(({ processed, total }) => [processed, total]), [
      [0, 2],
      [2, 2]
    ]);

    const zero = await execute({ ...projection, monthlyRate: "0", months: 13 });
    assert.deepEqual(zero, { kind: "projection", currency: "JPY", contributed: "23000", gain: "0", points: Array.from({ length: 14 }, (_, month) => ({ month, amount: String(10000 + month * 1000) })) });
    const loss = await execute({ ...projection, monthlyRate: "-100", months: 1 });
    assert.deepEqual(loss, {
      kind: "projection",
      currency: "JPY",
      contributed: "11000",
      gain: "-10000",
      points: [
        { month: 0, amount: "10000" },
        { month: 1, amount: "1000" }
      ]
    });

    const rounding = await execute({ ...projection, currency: "USD", initial: "1.00", contribution: "0.00", monthlyRate: "0.5", months: 1, scale: 2 });
    assert.deepEqual(rounding, {
      kind: "projection",
      currency: "USD",
      contributed: "1.00",
      gain: "0.00",
      points: [
        { month: 0, amount: "1.00" },
        { month: 1, amount: "1.00" }
      ]
    });

    const horizon = await execute({ ...projection, initial: "0", contribution: "1", monthlyRate: "0", months: 1200 });
    assert.equal(horizon.points.length, 1201);
    assert.deepEqual(horizon.points.at(-1), { month: 1200, amount: "1200" });
    assert.deepEqual(await execute({ kind: "multiply", currency: "JPY", amount: "2.5", quantity: "1", scale: 0, rounding: "half_even" }), { kind: "money", currency: "JPY", amount: "2" });
    await assert.rejects(execute({ ...input, otherCurrency: "USD" }));

    const reference = await execute({ kind: "reference" });
    assert.equal(reference.kind, "reference");
    assert.deepEqual(await execute({ kind: "reference" }), reference);
  } finally {
    await runtime.close();
  }
});
