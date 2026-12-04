/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */
import "../../messages/src/cli-language.mjs";

import { executeCommand } from "../src/commands.mjs";

try {
  const [name, ...args] = process.argv.slice(2);
  process.exitCode = executeCommand(name, args);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
