/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createPrivateKey, createPublicKey, sign } from "node:crypto";
import { readFileSync, writeFileSync, rmSync, existsSync, openSync, closeSync } from "node:fs";
import { basename, join } from "node:path";
import { homedir } from "node:os";
import { RELEASE_WORKFLOW } from "../config/release.mjs";
import { RELEASE_SOURCE } from "../../../shared/repository/config/manifest.mjs";
import { absolute, displayProjectPath } from "../../../shared/repository/filesystem/paths.mjs";
import { artifactFingerprint } from "./artifact-fingerprint.mjs";
import { licenceIdentity } from "./licensing/documents.mjs";
import messages from "../../../shared/messages/catalog.cjs";

export function signingKeyPath(environment = process.env, home = homedir()) {
  const configured = environment[RELEASE_SOURCE.signingKeyEnvironment];
  if (configured) return configured;

  const path = join(home, RELEASE_SOURCE.signingKeyDirectory, RELEASE_SOURCE.signingKeyFilename);
  return existsSync(path) ? path : null;
}

export function updateSigner(path = signingKeyPath(), publicKey = RELEASE_SOURCE.signaturePublicKey) {
  if (!path) throw new Error(messages.errorText("tooling.build.update_signing_required", RELEASE_SOURCE.signingKeyEnvironment));

  return signerFromKey(readFileSync(path), publicKey);
}

export function workflowUpdateSigner(environment = process.env, publicKey = RELEASE_SOURCE.signaturePublicKey) {
  const pem = environment[RELEASE_WORKFLOW.signingKeyVariable];
  if (!pem) throw new Error(messages.errorText("tooling.build.update_signing_secret", RELEASE_WORKFLOW.signingKeyVariable));

  delete environment[RELEASE_WORKFLOW.signingKeyVariable];
  return signerFromKey(pem, publicKey);
}

/** @param {string | Buffer} pem @param {string} publicKey */
function signerFromKey(pem, publicKey) {
  const key = createPrivateKey(pem);
  const expected = createPublicKey(publicKey);
  if (key.asymmetricKeyType !== "ed25519" || !createPublicKey(key).equals(expected)) throw new Error(messages.errorText("tooling.build.update_signing_key"));

  return (version, artifact, fingerprint) => {
    const payload = JSON.stringify({ version, name: basename(artifact), size: fingerprint.size, sha256: fingerprint.sha256, licence: licenceIdentity() });
    const signature = sign(null, Buffer.from(payload), key).toString("base64");
    return JSON.stringify({ payload, signature });
  };
}

export async function signDistribution(version, target, report, signer) {
  if (report.version !== version || report.platform !== target.platform || report.arch !== target.arch || !Array.isArray(report.files) || JSON.stringify(report.licence) !== JSON.stringify(licenceIdentity())) throw new Error(messages.errorText("tooling.build.update_signing_report"));

  return signArtifacts(version, target.installers, signer, report.files);
}

// Explicit signing accepts trusted local build outputs assembled from several hosts.
export async function signArtifacts(version, files, signer, recordedFiles = null) {
  const pending = [];
  const completed = [];
  for (const file of files) {
    const fingerprint = await artifactFingerprint(file);
    if (recordedFiles !== null) {
      const recorded = recordedFiles.filter((entry) => entry.file === file);
      if (recorded.length !== 1 || recorded[0].size !== fingerprint.size || recorded[0].sha256 !== fingerprint.sha256) throw new Error(messages.errorText("tooling.build.update_artifact", displayProjectPath(file)));
    }

    const signatureFile = `${file}${RELEASE_SOURCE.signatureSuffix}`;
    const destination = absolute(signatureFile);
    const document = signer(version, file, fingerprint);

    if (existsSync(destination)) {
      if (readFileSync(destination, "utf8") !== document) throw new Error(messages.errorText("tooling.build.update_signature_exists", displayProjectPath(destination)));
      completed.push(signatureFile);
    } else pending.push({ signatureFile, destination, document });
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

  return [...completed, ...pending.map(({ signatureFile }) => signatureFile)];
}
