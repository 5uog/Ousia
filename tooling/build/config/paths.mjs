/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ASSET_PATHS } from "../../repository/config/paths.mjs";

export const BUILD_PATHS = Object.freeze({ source: "src", native: "engine/Cargo.toml", styles: "src/ui/styles", document: "src/ui/index.html", assets: ASSET_PATHS.directory, appOutput: "build-artifacts/app", builderConfiguration: "build-artifacts/electron-builder.json", nativeLock: "engine/Cargo.lock" });
export const WORKER_LAYOUT = Object.freeze({ cargoCommand: "cargo", cargoEnvironment: "CARGO" });
