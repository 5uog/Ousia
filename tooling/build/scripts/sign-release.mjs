/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";

import { writeFileSync } from "node:fs";
import { artifactFingerprint } from "../src/artifact-fingerprint.mjs";
import { absolute } from "../../repository/src/paths.mjs";
import { BUILD_PATHS } from "../config/paths.mjs";
import { distribution } from "../src/distribution.mjs";
import { signDistribution, updateSigner } from "../src/update-signature.mjs";
import { readJson } from "../../repository/src/manifest.mjs";
import { MANIFEST_PATH } from "../../repository/config/paths.mjs";
import messages from "../../messages/src/catalog.cjs";

const signer = updateSigner();
const { version } = readJson(MANIFEST_PATH);
const report = readJson(BUILD_PATHS.distributionReport);
const files = await signDistribution(version, distribution(), report, signer);

for (const file of files) report.files.push(await artifactFingerprint(file));
writeFileSync(absolute(BUILD_PATHS.distributionReport), `${JSON.stringify(report, null, 2)}\n`);

for (const file of files) console.log(messages.logText("tooling.build.update_signed", file));
