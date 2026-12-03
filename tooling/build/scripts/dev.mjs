/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PROJECT_ROOT } from "../../repository/config/paths.mjs";
import { run } from "../../repository/src/process.mjs";
import { prepareDesktop } from "../src/desktop.mjs";
import { electronExecutable } from "../src/electron.mjs";

prepareDesktop();
run(electronExecutable(), [PROJECT_ROOT]);
