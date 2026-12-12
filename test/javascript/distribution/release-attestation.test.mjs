/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, posix } from "node:path";
import { test } from "node:test";
import { releaseAttestationMatrix, verifyReleaseAttestations } from "../../../tooling/build/src/distribution/release-attestation.mjs";
import { releaseAssetNames } from "../../../tooling/build/src/distribution/release-bundle.mjs";
import { releaseTargets } from "../../../tooling/build/src/distribution/distribution.mjs";
import { RELEASE_SOURCE } from "../../../tooling/repository/config/manifest.mjs";
import { MANIFEST_PATH } from "../../../tooling/repository/config/paths.mjs";
import { readJson } from "../../../tooling/repository/src/metadata/manifest.mjs";
import { attestationFixture } from "../fixtures/config/attestation.fixture.mjs";
import { releaseFixture } from "../fixtures/config/release.fixture.mjs";
import { referenceFingerprint } from "../helpers/fingerprint.mjs";
import { referenceSbom } from "../fixtures/release.fixture.mjs";
import messages from "../../../tooling/messages/src/catalog.cjs";
import { releaseAttestationCases as testData } from "../fixtures/distribution/release-attestation.fixture.mjs";

const { version } = readJson(MANIFEST_PATH);

test(messages.logText("test.distribution.attestation-matrix"), () => {
  const samples = testData.distributionAttestationMatrix;
  const { include } = releaseAttestationMatrix();
  const paths = (files) => files.map((file) => posix.join(attestationFixture.signedDirectory, basename(file)));
  const assets = include.flatMap(({ assets }) => assets.split(samples.lineSeparator));

  assert.equal(include.length, releaseFixture.targetCount);
  assert.equal(assets.length, releaseFixture.signedAssetCount);
  assert.deepEqual(assets.sort(), paths(releaseAssetNames()).sort());

  for (const target of releaseTargets()) {
    const [sbom] = paths([target.sbom]);
    const entry = include.find((candidate) => candidate.sbom === sbom);
    assert.ok(entry);
    assert.equal(entry.target, `${target.platform}-${target.arch}`);
    assert.equal(entry.predicate, attestationFixture.predicate.sbom);
    assert.deepEqual(entry.installers.split(samples.lineSeparator), paths(target.installers));

    const expected = paths([...target.installers, target.sbom]);
    assert.deepEqual(entry.assets.split(samples.lineSeparator).sort(), expected.flatMap((file) => [file, `${file}${RELEASE_SOURCE.signatureSuffix}`]).sort());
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
    return /** @type {typeof import("../../../tooling/repository/src/execution/process.mjs").run} */ (/** @type {unknown} */ ((command, args) => {
      assert.equal(command, samples.attestationExecutable);
      assert.deepEqual(args.slice(samples.commandStartIndex, samples.commandPrefixLength), samples.attestationCommandPrefix());
      assert.equal(args[args.indexOf(samples.repositoryOption) + 1], environment.GITHUB_REPOSITORY);
      assert.equal(args[args.indexOf(samples.signerWorkflowOption) + 1], attestationFixture.workflow);
      assert.equal(args[args.indexOf(samples.sourceDigestOption) + 1], environment.GITHUB_SHA);
      assert.equal(args[args.indexOf(samples.sourceRefOption) + 1], environment.GITHUB_REF);
      assert.equal(args[args.indexOf(samples.digestAlgorithmOption) + 1], "sha256");
      assert.ok(args.includes(samples.hostedRunnerRequirement));
      assert.equal(args[args.indexOf(samples.outputFormatOption) + 1], samples.jsonOutputFormat);

      const file = args[2];
      const type = args[args.indexOf(samples.predicateTypeOption) + 1];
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
      const [file, type] = calls.at(samples.lastCallIndex);
      assert.equal(error.message, messages.errorText("tooling.build.release_attestation", basename(file), type));
      return true;
    });
  }

  const before = calls.length;
  const invalidBundle = { message: messages.errorText("tooling.build.update_signing_report") };
  await assert.rejects(() => verifyReleaseAttestations(files.slice(samples.missingFirstArtifactIndex), environment, valid), invalidBundle);
  await assert.rejects(() => verifyReleaseAttestations([...files.slice(samples.missingFirstArtifactIndex), files[1]], environment, valid), invalidBundle);
  await assert.rejects(() => verifyReleaseAttestations(files, { ...environment, GITHUB_RUN_ID: samples.missingRunId }, valid), { message: messages.errorText("tooling.build.release_attestation_context") });
  assert.equal(calls.length, before);

  const failure = new Error();
  const unavailable = /** @type {typeof import("../../../tooling/repository/src/execution/process.mjs").run} */ (() => {
    throw failure;
  });
  await assert.rejects(() => verifyReleaseAttestations(files, environment, unavailable), (error) => error === failure);
});
