/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { findPackageJSON, registerHooks } from "node:module";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

export function appImageBuilderArguments(executable, args) {
  const preload = new URL(import.meta.url);
  preload.searchParams.set("preload", "1");
  return ["--import", preload.href, executable, ...args];
}

export function registerAppImageRouting(executable) {
  const manifest = findPackageJSON("app-builder-lib", pathToFileURL(executable));
  assert.ok(manifest);
  const target = pathToFileURL(join(dirname(manifest), "out", "targets", "linux", "appimage", "appImageUtil.js")).href;
  const binding = new URL("./appimage.mjs", import.meta.url).href;
  return registerHooks({
    load(url, context, nextLoad) {
      const result = nextLoad(url, context);
      if (url !== target) return result;
      const source = typeof result.source === "string" ? result.source : Buffer.from(result.source).toString("utf8");
      const anchor = "const appRunContent = generateAppRunScript(finalConfig)";
      assert.equal(source.split(anchor).length, 2);
      return { ...result, source: `import { prepareAppImageLauncher } from ${JSON.stringify(binding)};\n${source.replace(anchor, "const appRunContent = prepareAppImageLauncher(generateAppRunScript(finalConfig))")}` };
    }
  });
}

if (new URL(import.meta.url).searchParams.has("preload")) registerAppImageRouting(process.argv[1]);
