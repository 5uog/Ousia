/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../shared/messages/cli-language.mjs";

import { statSync } from "node:fs";
import { dirname, join } from "node:path";
import { LINUX_ELECTRON_SANDBOX } from "../../config/process.mjs";
import { electronExecutable } from "../../desktop/electron.mjs";
import { run } from "../../../../shared/repository/execution/process.mjs";
import messages from "../../../../shared/messages/catalog.cjs";

const { filename, owner, group, mode, permissionMask, privilegeCommand } = LINUX_ELECTRON_SANDBOX;
if (process.platform !== "linux") throw new Error(messages.errorText("tooling.build.sandbox_platform"));

const sandbox = join(dirname(electronExecutable()), filename);
run(privilegeCommand, ["chown", `${owner}:${group}`, sandbox]);
run(privilegeCommand, ["chmod", mode.toString(8), sandbox]);

const status = statSync(sandbox);
if (status.uid !== owner || status.gid !== group || (status.mode & permissionMask) !== mode) throw new Error(messages.errorText("tooling.build.sandbox_permissions"));
