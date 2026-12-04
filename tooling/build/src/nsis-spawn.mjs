/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { spawn as nativeSpawn } from "node:child_process";
import { statSync } from "node:fs";
import { basename, dirname, isAbsolute, join } from "node:path";

export function compilerModuleUrl(delegateUrl) {
  const url = new URL(import.meta.url);
  url.searchParams.set("delegate", delegateUrl);
  return url.href;
}

export function compilerInvocation(command, options, platform = process.platform) {
  if (platform !== "win32" || !isAbsolute(command) || basename(command).toLowerCase() !== "makensis.cmd") {
    return null;
  }

  const directory = join(dirname(command), "windows");
  const executable = join(directory, "makensis.exe");
  assert.ok(statSync(executable).isFile(), executable);

  const env = Object.fromEntries(Object.entries(options?.env ?? process.env).filter(([name]) => name.toUpperCase() !== "NSISDIR"));

  return {
    command: executable,
    options: {
      ...options,
      env: { ...env, NSISDIR: directory },
      shell: false,
      windowsVerbatimArguments: false
    }
  };
}

const delegateUrl = new URL(import.meta.url).searchParams.get("delegate");
const delegate = delegateUrl ? await import(delegateUrl) : null;
export const sync = delegate?.sync;
export default delegate?.default;

export function spawn(command, args, options) {
  const invocation = compilerInvocation(command, options);
  if (invocation) return nativeSpawn(invocation.command, args, invocation.options);

  assert.ok(typeof delegate?.spawn === "function");

  return delegate.spawn(command, args, options);
}
