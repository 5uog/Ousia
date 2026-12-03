/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { BUILD_PATHS, WORKER_LAYOUT } from "../../config/paths.mjs";
import { requirePath } from "../../../repository/src/paths.mjs";
import { run } from "../../../repository/src/process.mjs";

requirePath(BUILD_PATHS.nativeLock);
run(process.env[WORKER_LAYOUT.cargoEnvironment] || WORKER_LAYOUT.cargoCommand, ["build", "--locked", "--release", "--manifest-path", requirePath(BUILD_PATHS.native), ...(process.argv.includes("--current") ? [] : ["--target", "x86_64-pc-windows-msvc"])]);
