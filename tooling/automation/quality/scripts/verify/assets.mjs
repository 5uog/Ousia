/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../messages/cli-language.mjs";

import { BUILD_PATHS } from "../../../build/config/paths.mjs";
import { readJson } from "../../../../repository/metadata/manifest.mjs";
import { requirePath } from "../../../../repository/filesystem/paths.mjs";
import { verified } from "../../../../messages/report.mjs";
import { verifySvgAssets } from "../../svg-assets.mjs";

const directory = requirePath(BUILD_PATHS.assets);
const stems = Object.values(readJson(BUILD_PATHS.assetManifest));
verified("tooling.assets.verified", verifySvgAssets(directory, stems));
