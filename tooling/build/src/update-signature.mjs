/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createPrivateKey, createPublicKey, sign } from "node:crypto";
import { readFileSync, writeFileSync, rmSync, existsSync, openSync, closeSync } from "node:fs";
import { basename } from "node:path";
import { RELEASE_SOURCE } from "../../repository/config/manifest.mjs";
import { absolute } from "../../repository/src/paths.mjs";
import { artifactFingerprint } from "./artifact-fingerprint.mjs";
import messages from "../../messages/src/catalog.cjs";

export function updateSigner(path = process.env[RELEASE_SOURCE.signingKeyEnvironment], publicKey = RELEASE_SOURCE.signaturePublicKey) {
  if (!path) throw new Error(messages.errorText("tooling.build.update_signing_required", RELEASE_SOURCE.signingKeyEnvironment));

  const key = createPrivateKey(readFileSync(path));
  const expected = createPublicKey(publicKey);
  if (key.asymmetricKeyType !== "ed25519" || !createPublicKey(key).equals(expected)) throw new Error(messages.errorText("tooling.build.update_signing_key"));

  return (version, artifact, fingerprint) => {
    const payload = JSON.stringify({ version, name: basename(artifact), size: fingerprint.size, sha256: fingerprint.sha256 });
    const signature = sign(null, Buffer.from(payload), key).toString("base64");
    return JSON.stringify({ payload, signature });
  };
}

export async function signDistribution(version, target, report, signer) {
  if (report.version !== version || report.platform !== target.platform || report.arch !== target.arch || !Array.isArray(report.files)) throw new Error(messages.errorText("tooling.build.update_signing_report"));

  const pending = [];
  for (const file of target.installers) {
    const fingerprint = await artifactFingerprint(file);
    const recorded = report.files.filter((entry) => entry.file === file);
    if (recorded.length !== 1 || recorded[0].size !== fingerprint.size || recorded[0].sha256 !== fingerprint.sha256) throw new Error(messages.errorText("tooling.build.update_artifact", file));

    const signatureFile = `${file}${RELEASE_SOURCE.signatureSuffix}`;
    const destination = absolute(signatureFile);
    if (existsSync(destination)) throw new Error(messages.errorText("tooling.build.update_signature_exists", destination));

    pending.push({ signatureFile, destination, document: signer(version, file, fingerprint) });
  }

  const written = [];
  try {
    for (const { destination, document } of pending) {
      const handle = openSync(destination, "wx");
      written.push(destination);
      try {
        writeFileSync(handle, document);
      } finally {
        closeSync(handle);
      }
    }
  } catch (error) {
    for (const path of written) rmSync(path, { force: true });
    throw error;
  }

  return pending.map(({ signatureFile }) => signatureFile);
}
