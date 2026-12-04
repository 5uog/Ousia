/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */
import "../../messages/src/cli-language.mjs";

import { COMMANDS } from "../src/commands.mjs";
import { spawnCommand } from "../src/process.mjs";
import messages from "../../messages/src/catalog.cjs";

function dispatch(name, forwarded) {
  if (!Object.hasOwn(COMMANDS, name)) throw new Error(messages.errorText("tooling.invalid", name));
  const steps = COMMANDS[name];
  for (let index = 0; index < steps.length; index += 1) {
    const [command, ...args] = steps[index];
    if (index === steps.length - 1 && forwarded.length) {
      if (command === "npm" && args[0] === "run") args.push("--");
      args.push(...forwarded);
    }
    if (command === "npm") {
      if (!process.env.npm_execpath) throw new Error(messages.errorText("tooling.requirement", "npm_execpath"));
      args.unshift(process.env.npm_execpath);
    } else if (command !== "node") throw new Error(messages.errorText("tooling.invalid", command));
    const result = spawnCommand(process.execPath, args, { windowsHide: false });
    if (result.error || result.status === null) throw new Error(messages.errorText("tooling.command", command, result.error?.message ?? result.signal));
    if (result.status !== 0) return result.status;
  }
  return 0;
}

try {
  const [name, ...args] = process.argv.slice(2);
  process.exitCode = dispatch(name, args);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
