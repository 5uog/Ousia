/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";

import { mkdirSync, writeFileSync, readFileSync, createReadStream, statSync, rmSync } from "node:fs";
import { updateSigner } from "../src/update-signature.mjs";
import { RELEASE_SOURCE } from "../../repository/config/manifest.mjs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { findPackageJSON } from "node:module";
import assert from "node:assert/strict";
import { BUILD_DIRECTORY_REMOVAL, BUILD_PATHS } from "../config/paths.mjs";
import { distribution } from "../src/distribution.mjs";
import { builderArguments } from "../src/nsis.mjs";
import { absolute, requirePath } from "../../repository/src/paths.mjs";
import { readJson } from "../../repository/src/manifest.mjs";
import { run } from "../../repository/src/process.mjs";
import { MANIFEST_PATH, PROJECT_ROOT } from "../../repository/config/paths.mjs";
import messages from "../../messages/src/catalog.cjs";

const target = distribution();
const signer = updateSigner();
const { main } = readJson(MANIFEST_PATH);
if (typeof main !== "string" || !main.startsWith(`${BUILD_PATHS.appOutput}/`)) throw new Error(messages.errorText("tooling.requirement", "package.json main"));
requirePath(main);

const builderPath = findPackageJSON("electron-builder", import.meta.url);
assert.ok(builderPath);
const builder = JSON.parse(readFileSync(builderPath, "utf8"));
assert.equal(builder.name, "electron-builder");
const bin = typeof builder.bin === "string" ? builder.bin : builder.bin?.[builder.name];
if (typeof bin !== "string") throw new Error(messages.errorText("tooling.requirement", "electron-builder bin"));
const executable = requirePath(join(dirname(builderPath), bin));

const path = absolute(BUILD_PATHS.builderConfiguration);
mkdirSync(dirname(path), { recursive: true });
writeFileSync(path, `${JSON.stringify(target.configuration, null, 2)}\n`);

rmSync(absolute(BUILD_PATHS.distributionReport), { force: true });
for (const file of target.installers) {
  rmSync(absolute(file), { force: true });
  rmSync(absolute(`${file}${RELEASE_SOURCE.signatureSuffix}`), { force: true });
}
rmSync(absolute(target.directory), BUILD_DIRECTORY_REMOVAL);

run(process.execPath, builderArguments(executable, ["--projectDir", PROJECT_ROOT, "--config", path, ...target.args]));

const manifest = readJson(MANIFEST_PATH);
const files = [];

for (const file of [...target.installers, target.executable, join(target.resources, "app.asar"), target.worker]) {
  const path = requirePath(file);
  const stats = statSync(path);
  assert.ok(stats.isFile() && stats.size > 0, path);
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);

  const fingerprint = { file, size: stats.size, sha256: hash.digest("hex") };
  files.push(fingerprint);
  if (signer && target.installers.includes(file)) {
    const signatureFile = `${file}${RELEASE_SOURCE.signatureSuffix}`;
    const destination = absolute(signatureFile);
    signer(manifest.version, file, fingerprint, destination);
    const bytes = readFileSync(destination);
    files.push({ file: signatureFile, size: bytes.byteLength, sha256: createHash("sha256").update(bytes).digest("hex") });
  }
}

writeFileSync(absolute(BUILD_PATHS.distributionReport), `${JSON.stringify({ version: manifest.version, platform: target.platform, arch: target.arch, files }, null, 2)}\n`);
