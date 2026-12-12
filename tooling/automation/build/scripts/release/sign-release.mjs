/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../shared/messages/cli-language.mjs";

import { writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { artifactFingerprint } from "../../distribution/artifact-fingerprint.mjs";
import { absolute, displayProjectPath } from "../../../../shared/repository/filesystem/paths.mjs";
import { BUILD_METADATA, BUILD_PATHS } from "../../config/paths.mjs";
import { distribution, releaseTargets } from "../../distribution/distribution.mjs";
import { signArtifacts, signDistribution, updateSigner } from "../../distribution/update-signature.mjs";
import { readJson } from "../../../../shared/repository/metadata/manifest.mjs";
import { MANIFEST_PATH } from "../../../../shared/repository/config/paths.mjs";
import messages from "../../../../shared/messages/catalog.cjs";

const signer = updateSigner();
const { version } = readJson(MANIFEST_PATH);
const requested = process.argv.slice(2);
let files;

if (requested.length) {
  const allowed = new Set(releaseTargets().flatMap((target) => target.installers.map((file) => basename(file))));
  const targets = requested.map((file) => resolve(file));
  if (new Set(targets.map((file) => basename(file))).size !== targets.length || targets.some((file) => !allowed.has(basename(file)))) throw new Error(messages.errorText("tooling.invalid", requested.join(", ")));

  files = await signArtifacts(version, targets, signer);
} else {
  const report = readJson(BUILD_PATHS.distributionReport);
  files = await signDistribution(version, distribution(), report, signer);

  for (const file of files) {
    const fingerprint = await artifactFingerprint(file);
    report.files = report.files.filter((entry) => entry.file !== file);
    report.files.push(fingerprint);
  }

  writeFileSync(absolute(BUILD_PATHS.distributionReport), `${JSON.stringify(report, null, BUILD_METADATA.indentation)}\n`);
}

for (const file of files) console.log(messages.logText("tooling.build.update_signed", displayProjectPath(file)));
