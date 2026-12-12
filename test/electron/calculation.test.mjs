/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import messages from "../../tooling/shared/messages/catalog.cjs";
import { randomUUID, createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync, rmSync, renameSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { after, test } from "node:test";
import { setImmediate as immediate } from "node:timers/promises";
import { DatabaseSync } from "node:sqlite";
import { buildWorker } from "../../tooling/automation/build/rust.mjs";
import { BUILD_PATHS } from "../../tooling/automation/build/config/paths.mjs";
import { requirePath } from "../../tooling/shared/repository/filesystem/paths.mjs";
import { runCargo } from "../../tooling/shared/repository/execution/cargo.mjs";
import { compileSources } from "./helpers/compile.mjs";
import { createControlledRuntime } from "./mocks/calculation-runtime.mock.mjs";
import { calculationCases as testData } from "./fixtures/calculation.fixture.mjs";

const root = mkdtempSync(join(tmpdir(), testData.setup.temporaryScope));
after(() => rmSync(root, { recursive: true, force: true }));
const compiled = compileSources(testData.setup.compileSources(), join(root, testData.setup.compiledDirectory));

const require = createRequire(import.meta.url);
const load = (path) => require(join(compiled, testData.setup.sourceDirectory, path));

const { openStorage } = load("storage/entry.js");
const { createJobs } = load("jobs/entry.js");
const { createRuntime } = load("runtime/entry.js");
const { decodeEvent, encodeRequest } = load("runtime/protocol.js");

const { ApplicationFailure } = load("config/shared/messages/failure.js");
const { JOB_ARTIFACT } = load("constants/jobs.js");
const { WORKER_VERSION, WORKER_ERRORS, ROUNDING_MODES, WORKER_KIND } = load("constants/worker.js");
const { WORKER } = load("config/runtime/policy.js");
const queries = load("storage/database/queries/statements.json");
const migrations = load("storage/database/schemas/migrations.json");
const { SETTING_KEYS, STORAGE_PATHS } = load("config/storage/paths.js");

const fresh = () => mkdtempSync(join(root, testData.setup.storageScope));

const input = testData.setup.input();
const result = testData.setup.result();

const digest = (value) => createHash("sha256").update(value).digest("hex");
const identity = digest(testData.setup.engineIdentitySeed);

function manifest(storage) {
  return { schema: JOB_ARTIFACT.schema, jobId: randomUUID(), createdAt: new Date().toISOString(), input, outputRoot: storage.fileRoot(), engineSha256: identity, protocolVersion: WORKER_VERSION, resources: testData.setup.resources() };
}

test(messages.logText("test.calculation.migration"), () => {
  const samples = testData.calculationMigration;
  const directory = fresh();
  const db = new DatabaseSync(join(directory, STORAGE_PATHS.database));

  db.exec(queries.initialize);
  db.exec(migrations.history);

  for (const migration of migrations.migrations.slice(samples.legacyMigrationStart, samples.legacyMigrationEnd)) {
    for (const sql of migration.statements) db.exec(sql);

    db.prepare(queries.recordMigration).run(migration.version, digest(JSON.stringify(migration)), new Date().toISOString());
  }

  db.prepare(queries.writeSetting).run(samples.retainedSettingKey, JSON.stringify(samples.retainedSettingValue()), new Date().toISOString());
  db.close();

  let storage = openStorage(directory);
  assert.deepEqual(storage.settings.read(samples.retainedSettingReadKey), samples.expectedRetainedSetting());
  const store = storage.jobs;
  const queued = store.insert(manifest(storage));

  assert.throws(() => store.commitResult(queued.id, result));
  assert.throws(() => storage.relocate(fresh()));

  const interrupted = store.insert(manifest(storage));
  store.begin(interrupted.id, randomUUID());
  const cancelled = store.insert(manifest(storage));

  store.begin(cancelled.id, randomUUID());
  store.transition(cancelled.id, samples.runningState, samples.cancelRequestedState);

  const recovered = store.insert(manifest(storage));
  store.begin(recovered.id, randomUUID());
  storage.files.commit({ kind: JOB_ARTIFACT.kind, origin: recovered.id, data: Buffer.from(JSON.stringify({ manifest: recovered.manifest, result })) });

  const completed = store.insert(manifest(storage));
  store.begin(completed.id, randomUUID());
  store.progress(completed.id, samples.completedProgress());
  store.commitResult(completed.id, result);

  storage.close();
  storage = openStorage(directory);

  assert.equal(storage.jobs.get(queued.id).state, samples.expectedQueuedState);
  assert.equal(storage.jobs.get(interrupted.id).state, samples.expectedInterruptedState);
  assert.equal(storage.jobs.get(cancelled.id).state, samples.expectedCancelledState);
  assert.equal(storage.jobs.get(recovered.id).state, samples.expectedCompletedState);
  assert.deepEqual(storage.jobs.result(recovered.id).result, result);
  assert.deepEqual(storage.jobs.result(completed.id).result, result);

  storage.jobs.transition(queued.id, samples.queuedState, samples.cancelledState);

  const old = storage.fileRoot();

  storage.relocate(fresh());

  assert.notEqual(storage.fileRoot(), old);
  assert.deepEqual(storage.jobs.result(completed.id).result, result);
  storage.close();
});

test(messages.logText("test.calculation.file-commit"), () => {
  const samples = testData.calculationFileCommit;
  const directory = fresh();
  let storage = openStorage(directory);
  const base = storage.fileRoot();
  storage.close();

  const db = new DatabaseSync(join(directory, STORAGE_PATHS.database));

  db.exec(queries.initialize);

  const bytes = Buffer.from(samples.retainedContent);
  const ids = new Map();

  for (const [name, scenario] of Object.entries(samples.cases(samples.retainedContent))) {
    const id = randomUUID();
    ids.set(name, id);
    const object = `${STORAGE_PATHS.objects}/${id}`;
    const temporary = `${STORAGE_PATHS.staging}/${id}`;
    const now = new Date().toISOString();

    writeFileSync(join(base, temporary), Buffer.from(scenario.content));
    db.prepare(queries.insertFile).run(id, samples.fileKind, object, bytes.length, digest(bytes), samples.fileOrigin, now);
    db.prepare(queries.insertPending).run(id, temporary, now);
    if (scenario.renamed) renameSync(join(base, temporary), join(base, object));

    if (scenario.catalogMoved) {
      db.prepare(queries.moveFile).run(id);
      db.prepare(queries.movePending).run(now, id);
    }
  }

  db.close();
  storage = openStorage(directory);
  for (const name of samples.expectedRecoverable()) assert.deepEqual(storage.files.read(ids.get(name)), bytes);

  const rejected = ids.get(samples.expectedRejected);
  assert.throws(() => storage.files.get(rejected));
  assert.equal(existsSync(join(base, STORAGE_PATHS.staging, rejected)), false);
  storage.close();
});

test(messages.logText("test.calculation.queue-cancel"), async () => {
  const samples = testData.calculationQueueCancel;
  const storage = openStorage(fresh());
  const errors = [];

  const { runtime, controls } = createControlledRuntime(identity, samples.initialCancellationState);

  const operations = [];
  const outcomes = [];
  const jobs = createJobs(storage, runtime, () => {}, (id) => errors.push(id), (message) => operations.push(message.id), (id, state) => outcomes.push({ id, state, stored: storage.jobs.get(id).state }));
  const a = jobs.submit(input);
  const b = jobs.submit(input);
  const c = jobs.submit(input);
  await immediate();
  assert.equal(controls.length, samples.expectedRunningCount);
  assert.notEqual(controls[samples.cancellationControlIndex].id, a.id);
  jobs.cancel(a.id);
  assert.equal(controls[samples.cancellationControlIndex].cancelled, true);
  controls[samples.cancellationControlIndex].resolve(result);
  await immediate();
  assert.equal(storage.jobs.get(a.id).state, samples.expectedCancelledState);
  assert.throws(() => jobs.result(a.id));
  controls[samples.failingControlIndex].reject(new ApplicationFailure(samples.runtimeFailure()));
  await immediate();
  assert.equal(storage.jobs.get(b.id).state, samples.expectedFailedState);
  controls[samples.successfulControlIndex].resolve(result);
  await immediate();
  assert.equal(storage.jobs.get(c.id).state, samples.expectedCompletedState);
  assert.deepEqual(jobs.result(c.id).result, result);
  jobs.start();
  await immediate();
  assert.deepEqual(outcomes, [
    { id: b.id, state: samples.reportedFailedState, stored: samples.persistedFailedState },
    { id: c.id, state: samples.reportedCompletedState, stored: samples.persistedCompletedState }
  ]);
  assert.deepEqual(errors, samples.expectedErrors());
  assert.deepEqual(operations, samples.expectedOperations());
  await jobs.close();
  storage.close();
});

test(messages.logText("test.calculation.protocol"), () => {
  const samples = testData.calculationProtocol;
  const id = randomUUID();
  assert.equal(JSON.parse(encodeRequest(id, input))[1], id);
  assert.throws(() => decodeEvent(samples.malformedJson, id, input));
  assert.throws(() => decodeEvent(JSON.stringify([WORKER_VERSION, randomUUID(), samples.resultEvent, samples.moneyResult, samples.matchingCurrency, samples.expectedAmount]), id, input));
  assert.throws(() => decodeEvent(JSON.stringify([samples.unsupportedProtocolVersion, id, samples.resultEvent, samples.moneyResult, samples.matchingCurrency, samples.expectedAmount]), id, input));
  assert.throws(() => decodeEvent(JSON.stringify([WORKER_VERSION, id, samples.resultEvent, samples.moneyResult, samples.mismatchedCurrency, samples.expectedAmount]), id, input));
  assert.deepEqual(decodeEvent(JSON.stringify([WORKER_VERSION, id, samples.resultEvent, samples.moneyResult, samples.matchingCurrency, samples.expectedAmount]), id, input), { kind: samples.expectedEvent, value: result });

  assert.deepEqual(WORKER_KIND, samples.wireKinds());
  assert.deepEqual(WORKER_ERRORS, samples.acceptedErrorCodes());
  for (const code of samples.acceptedErrorCodes()) assert.deepEqual(decodeEvent(JSON.stringify([WORKER_VERSION, id, samples.errorEvent, code]), id, input), { kind: samples.errorEvent, code });
  assert.throws(() => decodeEvent(JSON.stringify([WORKER_VERSION, id, samples.errorEvent, samples.unsupportedErrorCode]), id, input));

  const { isCalculationInput } = load("config/runtime/schemas/validation.js");
  const multiplication = testData.calculationNativeWorker.halfEvenMultiplication();
  assert.deepEqual(ROUNDING_MODES, samples.acceptedRoundingModes());
  for (const mode of samples.acceptedRoundingModes()) assert.equal(isCalculationInput({ ...multiplication, rounding: mode }), true);
  assert.equal(isCalculationInput({ ...multiplication, rounding: samples.unsupportedRoundingMode }), false);
});

const projection = testData.setup.projection();
const projectionResult = testData.setup.projectionResult();

test(messages.logText("test.calculation.projection"), () => {
  const samples = testData.calculationProjection;
  const id = randomUUID();
  const { isCalculationInput } = load("config/runtime/schemas/validation.js");
  assert.equal(isCalculationInput(projection), true);

  for (const invalid of [
    { ...projection, months: samples.excessiveHorizon },
    { ...projection, months: samples.emptyHorizon },
    { ...projection, monthlyRate: samples.belowTotalLossRate },
    { ...projection, initial: samples.excessInitialPrecision },
    { ...projection, contribution: samples.negativeContribution }
  ]) assert.equal(isCalculationInput(invalid), false);

  assert.equal(isCalculationInput({ ...projection, months: samples.maximumHorizon, monthlyRate: samples.totalLossRate }), true);
  assert.deepEqual(JSON.parse(encodeRequest(id, projection)), [WORKER_VERSION, id, ...samples.expectedRequestTail()]);
  const frame = [WORKER_VERSION, id, ...samples.expectedResultTail()];
  assert.deepEqual(decodeEvent(JSON.stringify(frame), id, projection), { kind: samples.expectedEvent, value: projectionResult });

  for (const [index, replacement] of samples.corruptedResultFields()) {
    const corrupt = [...frame];
    corrupt[index] = replacement;
    assert.throws(() => decodeEvent(JSON.stringify(corrupt), id, projection));
  }

  assert.throws(() => decodeEvent(JSON.stringify([WORKER_VERSION, id, ...samples.invalidProgressTail()]), id, projection));
  const directory = fresh();
  let storage = openStorage(directory);
  const job = storage.jobs.insert({ ...manifest(storage), input: projection });
  storage.jobs.begin(job.id, id);
  storage.jobs.progress(job.id, samples.completedProgress());
  assert.throws(() => storage.jobs.commitResult(job.id, { ...projectionResult, gain: samples.inconsistentStoredGain }));
  storage.jobs.commitResult(job.id, projectionResult);
  storage.close();
  storage = openStorage(directory);
  assert.deepEqual(storage.jobs.result(job.id).result, projectionResult);
  storage.close();
});

test(messages.logText("test.calculation.monthly"), () => {
  const samples = testData.calculationMonthly;
  const id = randomUUID();
  const monthly = { ...projectionResult, points: samples.expectedMonthlyPoints() };
  const frame = [WORKER_VERSION, id, ...samples.monthlyResultTail()];
  const { isCalculationResult, matchesCalculationResult } = load("config/runtime/schemas/validation.js");
  const sparse = { ...projectionResult, points: samples.sparseMonthlyPoints() };
  assert.equal(isCalculationResult(monthly), true);
  assert.equal(isCalculationResult(sparse), false);
  assert.equal(matchesCalculationResult(projection, sparse), false);

  assert.deepEqual(decodeEvent(JSON.stringify(frame), id, projection), { kind: samples.expectedEvent, value: monthly });
  const invalid = [...frame];
  invalid[samples.intermediateMonthFieldIndex] = samples.duplicateFinalMonth;
  assert.throws(() => decodeEvent(JSON.stringify(invalid), id, projection));
  const directory = fresh();
  let storage = openStorage(directory);

  const jobs = [projectionResult, monthly].map((result) => {
    const job = storage.jobs.insert({ ...manifest(storage), input: projection });
    storage.jobs.begin(job.id, randomUUID());
    storage.jobs.progress(job.id, samples.completedProgress());
    storage.jobs.commitResult(job.id, result);
    return job.id;
  });

  storage.close();
  storage = openStorage(directory);
  assert.deepEqual(storage.jobs.result(jobs[0]).result, projectionResult);
  assert.deepEqual(storage.jobs.result(jobs[1]).result, monthly);
  storage.close();

  const long = { ...projection, initial: samples.longHorizonInitial, contribution: samples.longHorizonContribution, monthlyRate: samples.longHorizonRate, months: samples.longHorizonMonths };
  const points = Array.from(samples.longHorizonPointCount(), (_, month) => ({ month, amount: String(month) }));
  const longFrame = JSON.stringify([WORKER_VERSION, id, ...samples.longResultHeader(), ...points.flatMap(({ month, amount }) => [String(month), amount])]);
  assert.ok(Buffer.byteLength(longFrame) + 1 < WORKER.maxFrameBytes);
  assert.deepEqual(decodeEvent(longFrame, id, long).value.points, points);
});

test(messages.logText("test.calculation.job-delete"), () => {
  const samples = testData.calculationJobDelete;
  const directory = fresh();
  let storage = openStorage(directory);
  const job = storage.jobs.insert(manifest(storage));
  const retained = storage.jobs.insert(manifest(storage));
  assert.throws(() => storage.jobs.remove(retained.id));
  storage.jobs.begin(job.id, randomUUID());
  assert.throws(() => storage.jobs.remove(job.id));

  const completed = storage.jobs.commitResult(job.id, result);
  const artifact = storage.files.get(completed.artifact.id);
  const unrelated = storage.files.commit({ kind: samples.unrelatedArtifactKind, origin: job.id, data: Buffer.from(samples.unrelatedArtifactContent) });
  const file = join(storage.fileRoot(), artifact.relative_path);
  assert.equal(storage.jobs.remove(job.id), true);
  assert.equal(existsSync(file), false);
  assert.throws(() => storage.jobs.get(job.id));
  assert.throws(() => storage.jobs.result(job.id));
  assert.throws(() => storage.files.get(artifact.id));
  assert.equal(storage.jobs.get(retained.id).state, samples.expectedRetainedState);
  storage.jobs.transition(retained.id, samples.retainedQueuedState, samples.retainedCancelledState);
  assert.equal(storage.jobs.remove(retained.id), true);
  storage.close();
  storage = openStorage(directory);
  assert.deepEqual(storage.jobs.list(), samples.expectedList());
  assert.deepEqual(storage.files.read(unrelated.id), Buffer.from(samples.unrelatedArtifactContent));
  storage.close();
});

test(messages.logText("test.calculation.delete-recovery"), () => {
  const samples = testData.calculationDeleteRecovery;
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
  assert.deepEqual(storage.jobs.list(), samples.expectedList());
  storage.close();
  storage = openStorage(directory);
  assert.deepEqual(storage.jobs.list(), samples.expectedList());
  storage.close();
});

test(messages.logText("test.calculation.reset"), () => {
  const samples = testData.calculationReset;
  const directory = fresh();
  let storage = openStorage(directory);
  const original = storage.fileRoot();
  const file = storage.files.commit({ kind: samples.registeredFileKind, origin: samples.registeredFileOrigin, data: Buffer.from(samples.registeredFileContent) });
  storage.settings.writeWithFiles(samples.retainedSettingKey, samples.retainedSettingValue(), new Map([
    [samples.fileReferenceKey, file.id]
  ]));
  const queued = storage.jobs.insert(manifest(storage));
  assert.throws(() => storage.reset(), samples.activeResetError());
  assert.deepEqual(storage.settings.read(samples.retainedSettingReadKey), samples.expectedRetainedSetting());
  storage.jobs.transition(queued.id, samples.queuedState, samples.cancelledState);
  const completed = storage.jobs.insert(manifest(storage));
  storage.jobs.begin(completed.id, randomUUID());
  storage.jobs.commitResult(completed.id, result);
  storage.relocate(fresh());

  const relocated = storage.fileRoot();
  const registered = join(relocated, file.relative_path);
  const historical = join(original, file.relative_path);
  const sentinel = join(relocated, samples.externalSentinelName);
  writeFileSync(sentinel, samples.externalSentinelContent);
  writeFileSync(registered, samples.registeredCorruption);
  storage.reset();
  assert.equal(storage.settings.read(SETTING_KEYS.resetPending), true);
  assert.equal(storage.settings.read(samples.retainedSettingReadKey), undefined);
  assert.equal(storage.files.list().length, samples.expectedClearedFileCount);
  assert.equal(storage.jobs.list().length, samples.expectedClearedJobCount);
  assert.equal(existsSync(registered), true);
  storage.close();

  storage = openStorage(directory);
  assert.equal(storage.settings.read(SETTING_KEYS.resetPending), undefined);
  assert.equal(storage.fileRoot(), original);
  assert.equal(existsSync(registered), false);
  assert.equal(existsSync(historical), true);
  assert.equal(readFileSync(sentinel, "utf8"), samples.expectedSentinelContent);
  storage.close();

  storage = openStorage(directory);
  assert.equal(storage.fileRoot(), original);
  assert.equal(storage.files.list().length, samples.expectedClearedFileCount);
  storage.close();
});

test(messages.logText("test.calculation.native-worker"), async () => {
  const samples = testData.calculationNativeWorker;
  runCargo([samples.cargoTestCommand, samples.cargoLockedFlag, samples.cargoWorkspaceFlag, samples.cargoManifestFlag, requirePath(BUILD_PATHS.native)]);
  const runtime = createRuntime(buildWorker());
  const execute = (value) => runtime.execute(randomUUID(), value, runtime.identity(), () => {}).promise;
  try {
    assert.deepEqual(await execute(input), result);
    const progress = [];
    const calculated = await runtime.execute(randomUUID(), projection, runtime.identity(), (value) => progress.push(value)).promise;
    assert.deepEqual(calculated, { ...projectionResult, points: samples.expectedMonthlyPoints() });
    assert.deepEqual(progress.map(({ processed, total }) => [processed, total]), samples.expectedProgress());

    const zero = await execute({ ...projection, monthlyRate: samples.zeroGrowthRate, months: samples.zeroGrowthHorizon });
    assert.deepEqual(zero, { kind: samples.zeroGrowthResultKind, currency: samples.zeroGrowthCurrency, contributed: samples.zeroGrowthContributed, gain: samples.zeroGrowthGain, points: Array.from(samples.zeroGrowthPointCount(), (_, month) => ({ month, amount: String(samples.zeroGrowthExpectedInitial + month * samples.zeroGrowthExpectedContribution) })) });
    const loss = await execute({ ...projection, monthlyRate: samples.totalLossRate, months: samples.singlePeriod });
    assert.deepEqual(loss, samples.expectedLoss());

    const rounding = await execute({ ...projection, currency: samples.roundingCurrency, initial: samples.roundingInitial, contribution: samples.roundingContribution, monthlyRate: samples.halfMinorUnitGrowthRate, months: samples.singlePeriod, scale: samples.roundingScale });
    assert.deepEqual(rounding, samples.expectedRounding());

    const horizon = await execute({ ...projection, initial: samples.maximumHorizonInitial, contribution: samples.maximumHorizonContribution, monthlyRate: samples.zeroGrowthRate, months: samples.maximumHorizonMonths });
    assert.equal(horizon.points.length, samples.expectedMaximumHorizonPoints);
    assert.deepEqual(horizon.points.at(samples.finalPointIndex), samples.expectedMaximumHorizonEndpoint());
    assert.deepEqual(await execute(samples.halfEvenMultiplication()), samples.expectedHalfEvenResult());
    for (const { mode, positive, negative } of samples.roundingCases()) {
      const multiplication = { ...samples.halfEvenMultiplication(), rounding: mode };
      assert.deepEqual(await execute(multiplication), { ...samples.expectedHalfEvenResult(), amount: positive });
      assert.deepEqual(await execute({ ...multiplication, amount: samples.negativeHalfUnit }), { ...samples.expectedHalfEvenResult(), amount: negative });
    }
    await assert.rejects(execute({ ...input, otherCurrency: samples.mismatchedCurrency }));

    const reference = await execute(samples.referenceRequest());
    assert.equal(reference.kind, samples.expectedReferenceResultKind);
    assert.deepEqual(await execute(samples.referenceRequest()), reference);
  } finally {
    await runtime.close();
  }
});
