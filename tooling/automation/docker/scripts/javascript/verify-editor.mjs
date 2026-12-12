/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { readJson } from "../../../../shared/repository/metadata/manifest.mjs";
import { EDITOR_CONFIGURATION } from "../../config/validation.mjs";

assert.deepEqual(readJson(EDITOR_CONFIGURATION.devcontainer).customizations.vscode.extensions, readJson(EDITOR_CONFIGURATION.extensions).recommendations);
