/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { copyFileSync, lstatSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import { BUILD_PATHS } from "../config/paths.mjs";
import { DISTRIBUTION_PLATFORMS } from "../config/packaging.mjs";
import { artifactFingerprint } from "./artifact-fingerprint.mjs";
import { distribution } from "./distribution.mjs";
import { signArtifacts } from "./update-signature.mjs";
import { readJson } from "../../repository/src/manifest.mjs";
import { absolute } from "../../repository/src/paths.mjs";
import { MANIFEST_PATH } from "../../repository/config/paths.mjs";
import messages from "../../messages/src/catalog.cjs";

const reportName = basename(BUILD_PATHS.distributionReport);
const { version } = readJson(MANIFEST_PATH);

export function releaseTargets() {
  return Object.entries(DISTRIBUTION_PLATFORMS).flatMap(([platform, spec]) => Object.keys(spec.rustTargets).map((arch) => distribution(/** @type {NodeJS.Platform} */ (platform), /** @type {NodeJS.Architecture} */ (arch))));
}

function invalidReport() {
  throw new Error(messages.errorText("tooling.build.update_signing_report"));
}

async function verifyTarget(target, report, directory = null) {
  if (report.version !== version || report.platform !== target.platform || report.arch !== target.arch || !Array.isArray(report.files)) invalidReport();

  const files = [];
  for (const installer of target.installers) {
    const name = installer.replaceAll("\\", "/");
    const records = report.files.filter((entry) => typeof entry.file === "string" && entry.file.replaceAll("\\", "/") === name);
    const source = directory === null ? absolute(installer) : join(directory, basename(installer));
    if (!lstatSync(source).isFile()) invalidReport();
    const fingerprint = await artifactFingerprint(source);
    if (records.length !== 1 || records[0].size !== fingerprint.size || records[0].sha256 !== fingerprint.sha256) invalidReport();
    files.push(fingerprint);
  }
  return files;
}

/** @param {string} output @param {ReturnType<import("./distribution.mjs").distribution>} target @param {string} reportPath */
export async function collectReleaseTarget(output, target = distribution(), reportPath = BUILD_PATHS.distributionReport) {
  const report = readJson(reportPath);
  const files = await verifyTarget(target, report);
  const destination = absolute(output);
  mkdirSync(destination);
  try {
    for (const { file } of files) copyFileSync(file, join(destination, basename(file)));
    copyFileSync(absolute(reportPath), join(destination, reportName));
  } catch (error) {
    rmSync(destination, { recursive: true, force: true });
    throw error;
  }
}

/** @param {string} input @param {string} output @param {ReturnType<import("./update-signature.mjs").updateSigner>} signer */
export async function signReleaseBundle(input, output, signer) {
  const root = absolute(input);
  const targets = releaseTargets();
  const expected = targets.map(({ platform, arch }) => `release-input-${platform}-${arch}`);
  const folders = readdirSync(root, { withFileTypes: true });
  if (folders.length !== expected.length || folders.some((folder) => !folder.isDirectory() || !expected.includes(folder.name))) invalidReport();

  const verified = [];
  for (const target of targets) {
    const directory = join(root, `release-input-${target.platform}-${target.arch}`);
    const names = [reportName, ...target.installers.map((file) => basename(file))];
    const entries = readdirSync(directory, { withFileTypes: true });
    if (entries.length !== names.length || entries.some((entry) => !entry.isFile() || !names.includes(entry.name))) invalidReport();
    verified.push(...await verifyTarget(target, readJson(join(directory, reportName)), directory));
  }
  if (new Set(verified.map(({ file }) => basename(file))).size !== verified.length) invalidReport();

  const destination = absolute(output);
  mkdirSync(destination);
  try {
    const recorded = verified.map(({ file, size, sha256 }) => {
      const path = join(destination, basename(file));
      copyFileSync(file, path);
      return { file: path, size, sha256 };
    });
    const files = recorded.map(({ file }) => file);
    const signatures = await signArtifacts(version, files, signer, recorded);
    return [...files, ...signatures];
  } catch (error) {
    rmSync(destination, { recursive: true, force: true });
    throw error;
  }
}
