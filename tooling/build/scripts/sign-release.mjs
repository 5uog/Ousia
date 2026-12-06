/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";

import { writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { DISTRIBUTION_PLATFORMS } from "../config/packaging.mjs";
import { artifactFingerprint } from "../src/artifact-fingerprint.mjs";
import { absolute } from "../../repository/src/paths.mjs";
import { BUILD_PATHS } from "../config/paths.mjs";
import { distribution } from "../src/distribution.mjs";
import { signArtifacts, signDistribution, updateSigner } from "../src/update-signature.mjs";
import { readJson } from "../../repository/src/manifest.mjs";
import { MANIFEST_PATH } from "../../repository/config/paths.mjs";
import messages from "../../messages/src/catalog.cjs";

const signer = updateSigner();
const { version } = readJson(MANIFEST_PATH);
const requested = process.argv.slice(2);
let files;
if (requested.length) {
  const allowed = new Set(Object.entries(DISTRIBUTION_PLATFORMS).flatMap(([platform, spec]) => Object.keys(spec.rustTargets).flatMap((arch) => distribution(/** @type {NodeJS.Platform} */ (platform), /** @type {NodeJS.Architecture} */ (arch)).installers.map((file) => basename(file)))));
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
  writeFileSync(absolute(BUILD_PATHS.distributionReport), `${JSON.stringify(report, null, 2)}\n`);
}

for (const file of files) console.log(messages.logText("tooling.build.update_signed", file));
