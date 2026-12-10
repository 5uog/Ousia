/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { verifyTarReplacement } from "../../src/provisioning/npm-contract.mjs";

const [npmDirectory, installed, replacement, oldVersion, newVersion, tarName] = process.argv.slice(2);
verifyTarReplacement(npmDirectory, installed, replacement, oldVersion, newVersion, tarName);
