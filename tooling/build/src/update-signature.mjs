/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createPrivateKey, createPublicKey, sign } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { RELEASE_SOURCE } from "../../repository/config/manifest.mjs";
import messages from "../../messages/src/catalog.cjs";

export function updateSigner() {
  const path = process.env[RELEASE_SOURCE.signingKeyEnvironment];
  if (!path) {
    if (RELEASE_SOURCE.signaturePublicKey) throw new Error(messages.errorText("tooling.build.update_signing_key"));
    return null;
  }

  const key = createPrivateKey(readFileSync(path));
  const expected = createPublicKey(RELEASE_SOURCE.signaturePublicKey);
  if (key.asymmetricKeyType !== "ed25519" || !createPublicKey(key).equals(expected)) throw new Error(messages.errorText("tooling.build.update_signing_key"));

  return (version, artifact, fingerprint, destination) => {
    const payload = JSON.stringify({ version, name: basename(artifact), size: fingerprint.size, sha256: fingerprint.sha256 });
    const signature = sign(null, Buffer.from(payload), key).toString("base64");
    writeFileSync(destination, JSON.stringify({ payload, signature }), { flag: "wx" });
  };
}
