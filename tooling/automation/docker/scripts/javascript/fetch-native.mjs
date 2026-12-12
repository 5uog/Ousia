/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { BUILD_PATHS } from "../../../build/config/paths.mjs";
import { runCargo } from "../../../../shared/repository/execution/cargo.mjs";
import { requirePath } from "../../../../shared/repository/filesystem/paths.mjs";

runCargo(["fetch", "--locked", "--manifest-path", requirePath(BUILD_PATHS.native)]);
