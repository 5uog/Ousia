/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { verifyNode } from "../../src/provisioning/npm-contract.mjs";

const [root, npmDirectory, expectedTar, nodeDeclaration, tarName, actualNpmVersion] = process.argv.slice(2);
verifyNode(root, npmDirectory, expectedTar, nodeDeclaration, tarName, actualNpmVersion);
