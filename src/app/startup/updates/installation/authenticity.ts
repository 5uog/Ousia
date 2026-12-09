/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createPublicKey, verify } from "node:crypto";
import { RELEASE_SOURCE } from "../../../../config/settings/updates/release";
import type { ReleaseAsset } from "../../../../config/settings/updates/release";
import { isLicenceIdentity } from "../../../../config/app/licensing";
import type { LicenceIdentity } from "../../../../config/app/licensing";
import { exactRecord } from "../../../../config/shared/validation";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";

export function verifyReleaseSignature(version: string, asset: ReleaseAsset, document: string, publicKey = RELEASE_SOURCE.signaturePublicKey): LicenceIdentity {
  try {
    const envelope: unknown = JSON.parse(document);
    if (!publicKey || !exactRecord(envelope, ["payload", "signature"]) || typeof envelope.payload !== "string" || typeof envelope.signature !== "string") throw new ApplicationFailure({ id: "error.updates.signature" });

    const key = createPublicKey(publicKey);
    if (key.asymmetricKeyType !== "ed25519" || !verify(null, Buffer.from(envelope.payload), key, Buffer.from(envelope.signature, "base64"))) throw new ApplicationFailure({ id: "error.updates.signature" });

    const manifest: unknown = JSON.parse(envelope.payload);
    if (!exactRecord(manifest, ["version", "name", "size", "sha256", "licence"]) || manifest.version !== version || manifest.name !== asset.name || manifest.size !== asset.size || manifest.sha256 !== asset.digest || asset.digest === null || !isLicenceIdentity(manifest.licence)) throw new ApplicationFailure({ id: "error.updates.signature" });

    return manifest.licence;
  } catch (error) {
    if (error instanceof ApplicationFailure) throw error;
    throw new ApplicationFailure({ id: "error.updates.signature" }, error instanceof Error ? error.message : String(error));
  }
}
