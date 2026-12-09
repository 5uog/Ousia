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
import { RELEASE_SOURCE } from "../../../repository/config/manifest.mjs";
import { MANIFEST_PATH } from "../../../repository/config/paths.mjs";
import { readJson } from "../../../repository/src/metadata/manifest.mjs";
import { distribution } from "../../../build/src/distribution/distribution.mjs";
import { referenceFingerprint } from "../fixtures/fingerprint.fixture.mjs";
import { signArtifacts, signDistribution, signingKeyPath, updateSigner } from "../../../build/src/distribution/update-signature.mjs";
import messages from "../../../messages/src/catalog.cjs";

const { version } = readJson(MANIFEST_PATH);
const licenceContract = readJson("src/config/app/data/licensing.json");
const licence = { revision: licenceContract.revision, digests: Object.fromEntries(Object.entries(licenceContract.documents).map(([language, file]) => [language, referenceFingerprint(`${licenceContract.directory}/${file}`).sha256])) };

test(messages.logText("test.distribution.update-public-key"), () => {
  assert.equal(createPublicKey(RELEASE_SOURCE.signaturePublicKey).asymmetricKeyType, "ed25519");
  assert.throws(() => updateSigner(""));
});

test(messages.logText("test.distribution.update-signatures"), async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-signing-"));
  try {
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const keyDirectory = join(directory, RELEASE_SOURCE.signingKeyDirectory);
    const key = join(keyDirectory, RELEASE_SOURCE.signingKeyFilename);
    assert.equal(signingKeyPath({}, directory), null);
    mkdirSync(keyDirectory);
    writeFileSync(key, privateKey.export({ format: "pem", type: "pkcs8" }));
    assert.equal(signingKeyPath({}, directory), key);
    assert.equal(signingKeyPath({ [RELEASE_SOURCE.signingKeyEnvironment]: key }, join(directory, "other")), key);
    const trust = publicKey.export({ format: "pem", type: "spki" }).toString();
    assert.throws(() => updateSigner(key));
    const signer = updateSigner(key, trust);
    const target = distribution("win32", "x64");
    target.installers = target.installers.map((file) => join(directory, basename(file)));
    for (const file of target.installers) writeFileSync(file, basename(file));

    const report = { version, platform: target.platform, arch: target.arch, licence, files: target.installers.map(referenceFingerprint) };
    const signatures = target.installers.map((file) => `${file}${RELEASE_SOURCE.signatureSuffix}`);
    await assert.rejects(() => signDistribution(version, target, { ...report, version: "0.0.0" }, signer));
    const changed = target.installers[1];
    writeFileSync(changed, "changed");
    await assert.rejects(() => signDistribution(version, target, report, signer));
    assert.ok(signatures.every((file) => !existsSync(file)));
    writeFileSync(changed, basename(changed));

    assert.deepEqual(await signDistribution(version, target, report, signer), signatures);
    for (const [index, file] of signatures.entries()) {
      const { payload, signature } = JSON.parse(readFileSync(file, "utf8"));
      assert.equal(verify(null, Buffer.from(payload), publicKey, Buffer.from(signature, "base64")), true);
      const { file: artifact, size, sha256 } = report.files[index];
      assert.deepEqual(JSON.parse(payload), { version, name: basename(artifact), size, sha256, licence });
    }
    assert.deepEqual(await signDistribution(version, target, report, signer), signatures);
    const foreign = [...distribution("darwin", "arm64").installers, ...distribution("linux", "x64").installers].map((file) => join(directory, basename(file)));
    for (const file of foreign) writeFileSync(file, basename(file));
    const all = [...target.installers, ...foreign];
    const signed = await signArtifacts(version, all, signer);
    assert.equal(signed.length, 4);
    for (const file of signed) {
      const { payload, signature } = JSON.parse(readFileSync(file, "utf8"));
      assert.equal(verify(null, Buffer.from(payload), publicKey, Buffer.from(signature, "base64")), true);
    }
    writeFileSync(signatures[0], "invalid");
    await assert.rejects(() => signDistribution(version, target, report, signer));
    assert.equal(readFileSync(signatures[0], "utf8"), "invalid");
    assert.ok(signatures.every((file) => existsSync(file)));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
