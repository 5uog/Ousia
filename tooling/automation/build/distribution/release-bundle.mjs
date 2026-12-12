/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createPublicKey, verify } from "node:crypto";
import { copyFileSync, lstatSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { BUILD_PATHS } from "../config/paths.mjs";
import { RELEASE_WORKFLOW } from "../config/release.mjs";
import { releaseAuthenticationPolicy } from "./authentication/policy.mjs";
import { verifyNativeAuthentication } from "./authentication/verify.mjs";
import { verifySbom } from "./sbom/contract.mjs";
import { artifactFingerprint } from "./artifact-fingerprint.mjs";
import { distribution, releaseTargets } from "./distribution.mjs";
import { licenceIdentity } from "./licensing/documents.mjs";
import { signArtifacts } from "./update-signature.mjs";
import { readJson } from "../../../shared/repository/metadata/manifest.mjs";
import { absolute } from "../../../shared/repository/filesystem/paths.mjs";
import { RELEASE_SOURCE } from "../../../shared/repository/config/manifest.mjs";
import { MANIFEST_PATH } from "../../../shared/repository/config/paths.mjs";
import messages from "../../../shared/messages/catalog.cjs";

const reportName = basename(BUILD_PATHS.distributionReport);
const { version } = readJson(MANIFEST_PATH);

function invalidReport() {
  throw new Error(messages.errorText("tooling.build.update_signing_report"));
}

async function verifyTarget(target, report, environment, directory = null) {
  if (report.version !== version || report.platform !== target.platform || report.arch !== target.arch || !Array.isArray(report.files) || JSON.stringify(report.licence) !== JSON.stringify(licenceIdentity())) invalidReport();

  if (!isDeepStrictEqual(report.nativeAuthentication, releaseAuthenticationPolicy(target.platform, environment))) throw new Error(messages.errorText("tooling.build.native_signing_invalid", target.platform));

  const files = [];
  for (const installer of [...target.installers, target.sbom]) {
    const name = installer.replaceAll("\\", "/");
    const records = report.files.filter((entry) => typeof entry.file === "string" && entry.file.replaceAll("\\", "/") === name);
    const source = directory === null ? absolute(installer) : join(directory, basename(installer));
    if (!lstatSync(source).isFile()) invalidReport();
    const fingerprint = await artifactFingerprint(source);
    if (records.length !== 1 || records[0].size !== fingerprint.size || records[0].sha256 !== fingerprint.sha256) invalidReport();
    files.push(fingerprint);
  }
  verifySbom(readJson(files.at(-1).file), version, target, files.slice(0, -1));
  return files;
}

/** @param {string} output @param {ReturnType<import("./distribution.mjs").distribution>} target @param {string} reportPath */
export async function collectReleaseTarget(output, target = distribution(), reportPath = BUILD_PATHS.distributionReport, environment = process.env) {
  const report = readJson(reportPath);
  const files = await verifyTarget(target, report, environment);
  verifyNativeAuthentication(target, report.nativeAuthentication);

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
export async function signReleaseBundle(input, output, signer, environment = process.env) {
  const root = absolute(input);
  const targets = releaseTargets();
  const expected = targets.map(({ platform, arch }) => `${RELEASE_WORKFLOW.inputPrefix}${platform}-${arch}`);
  const folders = readdirSync(root, { withFileTypes: true });
  if (folders.length !== expected.length || folders.some((folder) => !folder.isDirectory() || !expected.includes(folder.name))) invalidReport();

  const verified = [];
  for (const target of targets) {
    const directory = join(root, `${RELEASE_WORKFLOW.inputPrefix}${target.platform}-${target.arch}`);
    const names = [reportName, ...[...target.installers, target.sbom].map((file) => basename(file))];
    const entries = readdirSync(directory, { withFileTypes: true });
    if (entries.length !== names.length || entries.some((entry) => !entry.isFile() || !names.includes(entry.name))) invalidReport();
    verified.push(...await verifyTarget(target, readJson(join(directory, reportName)), environment, directory));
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

export function releaseAssetNames(targets = releaseTargets()) {
  return targets.flatMap(({ installers, sbom }) => [...installers, sbom].flatMap((file) => {
    const name = basename(file);
    return [name, `${name}${RELEASE_SOURCE.signatureSuffix}`];
  }));
}

/** @param {string} input @param {string} publicKey */
export async function verifyReleaseBundle(input, publicKey = RELEASE_SOURCE.signaturePublicKey) {
  const root = absolute(input);
  const names = releaseTargets().flatMap(({ installers, sbom }) => [...installers, sbom].map((file) => basename(file)));
  const expected = releaseAssetNames();
  const entries = readdirSync(root, { withFileTypes: true });
  if (entries.length !== expected.length || entries.some((entry) => !entry.isFile() || !expected.includes(entry.name))) invalidReport();

  const key = createPublicKey(publicKey);
  if (key.asymmetricKeyType !== "ed25519") invalidReport();
  for (const name of names) {
    const { size, sha256 } = await artifactFingerprint(join(root, name));
    const path = join(root, `${name}${RELEASE_SOURCE.signatureSuffix}`);
    if (lstatSync(path).size > RELEASE_SOURCE.signatureMaxBytes) invalidReport();
    const { payload, signature } = readJson(path);
    if (payload !== JSON.stringify({ version, name, size, sha256, licence: licenceIdentity() }) || typeof signature !== "string" || !verify(null, Buffer.from(payload), key, Buffer.from(signature, "base64"))) invalidReport();
  }
  for (const target of releaseTargets()) {
    const installers = await Promise.all(target.installers.map((file) => artifactFingerprint(join(root, basename(file)))));
    verifySbom(readJson(join(root, basename(target.sbom))), version, target, installers);
  }
  return expected.map((name) => join(root, name));
}
