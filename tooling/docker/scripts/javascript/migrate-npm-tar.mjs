/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NPM_TAR_CONTRACT_PATH } from "../../config/provisioning.mjs";
import { DOCKER_PATCH_ROOT } from "../../../repository/config/paths.mjs";
import { migrateTarConsumers } from "../../src/javascript/npm-tar-migration.mjs";

const [root, npmDirectory, installed, replacement, oldVersion, newVersion, tarName] = process.argv.slice(2);
const migration = JSON.parse(readFileSync(join(root, NPM_TAR_CONTRACT_PATH), "utf8"));

migrateTarConsumers(npmDirectory, installed, replacement, oldVersion, newVersion, tarName, migration, join(root, DOCKER_PATCH_ROOT));
