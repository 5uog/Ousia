/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, posix } from "node:path";
import { test } from "node:test";
import { releaseAttestationMatrix, verifyReleaseAttestations } from "../../../build/src/distribution/release-attestation.mjs";
import { releaseAssetNames } from "../../../build/src/distribution/release-bundle.mjs";
import { releaseTargets } from "../../../build/src/distribution/distribution.mjs";
import { RELEASE_SOURCE } from "../../../repository/config/manifest.mjs";
import { MANIFEST_PATH } from "../../../repository/config/paths.mjs";
import { readJson } from "../../../repository/src/metadata/manifest.mjs";
import { attestationFixture } from "../fixtures/config/attestation.fixture.mjs";
import { releaseFixture } from "../fixtures/config/release.fixture.mjs";
import { referenceFingerprint } from "../fixtures/fingerprint.fixture.mjs";
import { referenceSbom } from "../fixtures/release.fixture.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { releaseAttestationCases as testData } from "../fixtures/distribution/release-attestation.fixture.mjs";

const { version } = readJson(MANIFEST_PATH);

test(messages.logText("test.distribution.attestation-matrix"), () => {
  const samples = testData.distributionAttestationMatrix;
  const { include } = releaseAttestationMatrix();
  const paths = (files) => files.map((file) => posix.join(attestationFixture.signedDirectory, basename(file)));
  const assets = include.flatMap(({ assets }) => assets.split(samples.split));

  assert.equal(include.length, releaseFixture.targetCount);
  assert.equal(assets.length, releaseFixture.signedAssetCount);
  assert.deepEqual(assets.sort(), paths(releaseAssetNames()).sort());

  for (const target of releaseTargets()) {
    const [sbom] = paths([target.sbom]);
    const entry = include.find((candidate) => candidate.sbom === sbom);
    assert.ok(entry);
    assert.equal(entry.target, `${target.platform}-${target.arch}`);
    assert.equal(entry.predicate, attestationFixture.predicate.sbom);
    assert.deepEqual(entry.installers.split(samples.split), paths(target.installers));

    const expected = paths([...target.installers, target.sbom]);
    assert.deepEqual(entry.assets.split(samples.split).sort(), expected.flatMap((file) => [file, `${file}${RELEASE_SOURCE.signatureSuffix}`]).sort());
  }
});

test(messages.logText("test.distribution.attestation-verification"), async (t) => {
  const samples = testData.distributionAttestationVerification;
  const directory = mkdtempSync(join(tmpdir(), releaseFixture.scope.bundle));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const files = releaseAssetNames().map((name) => join(directory, name));
  const inventories = new Map();
  for (const file of files) writeFileSync(file, basename(file));

  for (const target of releaseTargets()) {
    const installers = target.installers.map((file) => join(directory, basename(file)));
    const inventory = referenceSbom(version, target, installers.map(referenceFingerprint));
    writeFileSync(join(directory, basename(target.sbom)), JSON.stringify(inventory));
    for (const installer of installers) inventories.set(installer, inventory);
  }

  const { environment, predicate, runInvocationURI } = attestationFixture;
  const calls = [];
  const expectedCalls = [...files.map((file) => [file, predicate.provenance]), ...[...inventories.keys()].map((file) => [file, predicate.sbom])];

  /** @param {(entry: any, isInventory: boolean) => any[]} respond */
  function runner(respond) {
    return /** @type {typeof import("../../../repository/src/execution/process.mjs").run} */ (/** @type {unknown} */ ((command, args) => {
      assert.equal(command, samples.expectedCommand);
      assert.deepEqual(args.slice(samples.slice, samples.sliceSecond), samples.expectedSlice());
      assert.equal(args[args.indexOf(samples.indexOf) + 1], environment.GITHUB_REPOSITORY);
      assert.equal(args[args.indexOf(samples.indexOfSignerWorkflow) + 1], attestationFixture.workflow);
      assert.equal(args[args.indexOf(samples.indexOfSourceDigest) + 1], environment.GITHUB_SHA);
      assert.equal(args[args.indexOf(samples.indexOfSourceRef) + 1], environment.GITHUB_REF);
      assert.equal(args[args.indexOf(samples.indexOfDigestAlg) + 1], "sha256");
      assert.ok(args.includes(samples.includes));
      assert.equal(args[args.indexOf(samples.indexOfFormat) + 1], samples.expectedValue);

      const file = args[2];
      const type = args[args.indexOf(samples.indexOfPredicateType) + 1];
      calls.push([file, type]);
      const isInventory = type === predicate.sbom;
      const subject = {
        name: basename(file),
        digest: { sha256: referenceFingerprint(file).sha256 }
      };
      const entry = {
        runInvocationURI,
        subjects: [subject],
        predicate: isInventory ? inventories.get(file) : samples.predicate()
      };

      return { stdout: JSON.stringify(respond(entry, isInventory)) };
    }));
  }

  const valid = runner((entry) => [entry]);
  await verifyReleaseAttestations(files, environment, valid);
  assert.equal(inventories.size, attestationFixture.installerCount);
  assert.deepEqual(calls, expectedCalls);

  const invalidResponses = [
    () => [],
    (entry) => [
      { ...entry, runInvocationURI: attestationFixture.wrongRunInvocationURI }
    ],
    (entry) => [
      { ...entry, runInvocationURI: attestationFixture.malformedRunInvocationURI }
    ],
    (entry) => {
      entry.subjects[0].name = releaseFixture.extraFile;
      return [entry];
    },
    (entry) => {
      entry.subjects[0].digest.sha256 = releaseFixture.wrongDigest;
      return [entry];
    },
    (entry, isInventory) => {
      if (isInventory) entry.predicate = { ...entry.predicate, components: samples.components() };
      return [entry];
    },
    (entry, isInventory) => {
      if (isInventory) entry.runInvocationURI = attestationFixture.wrongRunInvocationURI;
      return [entry];
    }
  ];

  for (const invalid of invalidResponses) {
    const first = calls.length;
    await assert.rejects(() => verifyReleaseAttestations(files, environment, runner(invalid)), (error) => {
      assert.ok(calls.length > first);
      assert.ok(error instanceof Error);
      const [file, type] = calls.at(samples.at);
      assert.equal(error.message, messages.errorText("tooling.build.release_attestation", basename(file), type));
      return true;
    });
  }

  const before = calls.length;
  const invalidBundle = { message: messages.errorText("tooling.build.update_signing_report") };
  await assert.rejects(() => verifyReleaseAttestations(files.slice(samples.sliceValue1), environment, valid), invalidBundle);
  await assert.rejects(() => verifyReleaseAttestations([...files.slice(samples.sliceValue1), files[1]], environment, valid), invalidBundle);
  await assert.rejects(() => verifyReleaseAttestations(files, { ...environment, GITHUB_RUN_ID: samples.gITHUBRUNID }, valid), { message: messages.errorText("tooling.build.release_attestation_context") });
  assert.equal(calls.length, before);

  const failure = new Error();
  const unavailable = /** @type {typeof import("../../../repository/src/execution/process.mjs").run} */ (() => {
    throw failure;
  });
  await assert.rejects(() => verifyReleaseAttestations(files, environment, unavailable), (error) => error === failure);
});
