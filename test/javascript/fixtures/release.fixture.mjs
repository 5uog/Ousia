/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readJson } from "../../../tooling/repository/src/metadata/manifest.mjs";
import { referenceFingerprint } from "../helpers/fingerprint.mjs";
import { releaseFixture } from "./config/release.fixture.mjs";

export function referenceLicence() {
  const contract = readJson(releaseFixture.licenceContract);
  return { revision: contract.revision, digests: Object.fromEntries(Object.entries(contract.documents).map(([language, file]) => [language, referenceFingerprint(`${contract.directory}/${file}`).sha256])) };
}

export function referenceSbom(version, target, files) {
  return {
    bomFormat: releaseFixture.bomFormat,
    specVersion: releaseFixture.specVersion,
    version: releaseFixture.documentVersion,
    metadata: {
      component: { type: releaseFixture.component.application, name: releaseFixture.productName, version },
      properties: [
        { name: releaseFixture.property.platform, value: target.platform },
        { name: releaseFixture.property.architecture, value: target.arch }
      ]
    },
    components: files.map(({ file, size, sha256 }) => {
      const name = file.replaceAll("\\", "/").split("/").at(-1);
      return {
        type: releaseFixture.component.file,
        "bom-ref": `${releaseFixture.installerEvidence}:${name}`,
        name,
        hashes: [
          { alg: releaseFixture.hashAlgorithm, content: sha256 }
        ],
        properties: [
          { name: releaseFixture.property.evidence, value: releaseFixture.installerEvidence },
          { name: releaseFixture.property.size, value: String(size) }
        ]
      };
    })
  };
}
