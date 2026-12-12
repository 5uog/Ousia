/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { test } from "node:test";
import { RELEASE_SOURCE } from "../../tooling/shared/repository/config/manifest.mjs";
import { MANIFEST_PATH } from "../../tooling/shared/repository/config/paths.mjs";
import { readJson } from "../../tooling/shared/repository/metadata/manifest.mjs";
import { distribution } from "../../tooling/automation/build/distribution/distribution.mjs";
import { referenceFingerprint } from "./helpers/fingerprint.mjs";
import { referenceLicence } from "./fixtures/release-reference.fixture.mjs";
import { releaseFixture } from "./fixtures/release.fixture.mjs";
import { signArtifacts, signDistribution, signingKeyPath, updateSigner } from "../../tooling/automation/build/distribution/update-signature.mjs";
import messages from "../../tooling/shared/messages/catalog.cjs";
import { updateSignatureCases as testData } from "./fixtures/update-signature.fixture.mjs";

const { version } = readJson(MANIFEST_PATH);
const licence = referenceLicence();

test(messages.logText("test.distribution.update-public-key"), () => {
  const samples = testData.distributionUpdatePublicKey;
  assert.equal(createPublicKey(RELEASE_SOURCE.signaturePublicKey).asymmetricKeyType, releaseFixture.keyAlgorithm);
  assert.throws(() => updateSigner(samples.missingSigningKey));
});

test(messages.logText("test.distribution.update-signatures"), async () => {
  const samples = testData.distributionUpdateSignatures;
  const directory = mkdtempSync(join(tmpdir(), releaseFixture.scope.signing));
  try {
    const { privateKey, publicKey } = generateKeyPairSync(releaseFixture.keyAlgorithm);
    const keyDirectory = join(directory, RELEASE_SOURCE.signingKeyDirectory);
    const key = join(keyDirectory, RELEASE_SOURCE.signingKeyFilename);
    assert.equal(signingKeyPath(samples.emptyEnvironment(), directory), null);
    mkdirSync(keyDirectory);
    writeFileSync(key, privateKey.export(releaseFixture.privateKeyFormat));
    assert.equal(signingKeyPath(samples.emptyEnvironment(), directory), key);
    assert.equal(signingKeyPath({ [RELEASE_SOURCE.signingKeyEnvironment]: key }, join(directory, samples.alternateWorkingDirectory)), key);
    const trust = publicKey.export(releaseFixture.publicKeyFormat).toString();
    assert.throws(() => updateSigner(key));
    const signer = updateSigner(key, trust);
    const target = distribution(samples.windowsPlatform, samples.x64Architecture);
    target.installers = target.installers.map((file) => join(directory, basename(file)));
    for (const file of target.installers) writeFileSync(file, basename(file));

    const report = { version, platform: target.platform, arch: target.arch, licence, files: target.installers.map(referenceFingerprint) };
    const signatures = target.installers.map((file) => `${file}${RELEASE_SOURCE.signatureSuffix}`);
    await assert.rejects(() => signDistribution(version, target, { ...report, version: releaseFixture.wrongVersion }, signer));
    const changed = target.installers[1];
    writeFileSync(changed, releaseFixture.changedContent);
    await assert.rejects(() => signDistribution(version, target, report, signer));
    assert.ok(signatures.every((file) => !existsSync(file)));
    writeFileSync(changed, basename(changed));

    assert.deepEqual(await signDistribution(version, target, report, signer), signatures);
    for (const [index, file] of signatures.entries()) {
      const { payload, signature } = JSON.parse(readFileSync(file, "utf8"));
      assert.equal(verify(samples.defaultVerificationAlgorithm, Buffer.from(payload), publicKey, Buffer.from(signature, releaseFixture.signatureEncoding)), true);
      const { file: artifact, size, sha256 } = report.files[index];
      assert.deepEqual(JSON.parse(payload), { version, name: basename(artifact), size, sha256, licence });
    }
    assert.deepEqual(await signDistribution(version, target, report, signer), signatures);
    const foreign = [...distribution(samples.macPlatform, samples.arm64Architecture).installers, ...distribution(samples.linuxPlatform, samples.x64Architecture).installers].map((file) => join(directory, basename(file)));
    for (const file of foreign) writeFileSync(file, basename(file));
    const all = [...target.installers, ...foreign];
    const signed = await signArtifacts(version, all, signer);
    assert.equal(signed.length, samples.expectedSignedArtifactCount);
    for (const file of signed) {
      const { payload, signature } = JSON.parse(readFileSync(file, "utf8"));
      assert.equal(verify(samples.defaultVerificationAlgorithm, Buffer.from(payload), publicKey, Buffer.from(signature, releaseFixture.signatureEncoding)), true);
    }
    writeFileSync(signatures[0], releaseFixture.invalidSignature);
    await assert.rejects(() => signDistribution(version, target, report, signer));
    assert.equal(readFileSync(signatures[0], "utf8"), releaseFixture.invalidSignature);
    assert.ok(signatures.every((file) => existsSync(file)));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
