/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PROJECT_ROOT } from "../../repository/config/paths.mjs";
import { run } from "../../repository/src/process.mjs";
import { prepareDesktop } from "../src/desktop.mjs";
import { electronExecutable } from "../src/electron.mjs";
import { PRODUCT_NAME } from "../../repository/src/manifest.mjs";
import messages from "../../messages/index.js";

prepareDesktop();
const executable = electronExecutable();
console.log(messages.logText("tooling.dev.launch", PRODUCT_NAME));
run(executable, [PROJECT_ROOT], { windowsHide: false });
