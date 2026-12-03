/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { findPackageJSON, registerHooks } from "node:module";
import { dirname, isAbsolute, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { compilerModuleUrl } from "./nsis-spawn.mjs";

export function builderArguments(executable, args, platform = process.platform) {
  if (platform !== "win32") return [executable, ...args];

  const preload = new URL(import.meta.url);
  preload.searchParams.set("preload", "1");

  return ["--import", preload.href, executable, ...args];
}

function within(directory, file) {
  const path = relative(directory, file);
  return path !== "" && !isAbsolute(path) && path !== ".." && !path.startsWith(`..${sep}`);
}

export function registerCompilerRouting(executable) {
  // Resolve the builder's own transitive dependency from its CLI, not from Ousia's dependency root.
  const packageName = "builder-util";
  const manifest = findPackageJSON(packageName, pathToFileURL(executable));
  assert.ok(manifest, packageName);
  const directory = dirname(manifest);

  return registerHooks({
    resolve(specifier, context, nextResolve) {
      const resolved = nextResolve(specifier, context);
      if (specifier !== "cross-spawn" || !context.parentURL?.startsWith("file:") || !within(directory, fileURLToPath(context.parentURL))) {
        return resolved;
      }
      // NSIS receives its original argv directly, without a second cmd.exe quotation pass.
      return { url: compilerModuleUrl(resolved.url), format: "module", shortCircuit: true };
    }
  });
}

if (new URL(import.meta.url).searchParams.has("preload")) {
  assert.equal(process.platform, "win32");
  registerCompilerRouting(process.argv[1]);
}
