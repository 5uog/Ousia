/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEPENDENCY_DIRECTORY } from "../../../shared/repository/config/paths.mjs";

export const EDITOR_CONFIGURATION = Object.freeze({ devcontainer: ".devcontainer/devcontainer.json", extensions: ".vscode/extensions.json" });
export const NATIVE_LIBRARIES = Object.freeze({ directory: `${DEPENDENCY_DIRECTORY}/@duckdb`, pattern: /\.(?:node|so(?:\..+)?)$/u, command: "ldd", unresolved: /\bnot found\b/u });
