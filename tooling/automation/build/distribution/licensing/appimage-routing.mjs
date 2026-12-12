/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { readFileSync, realpathSync } from "node:fs";
import { findPackageJSON, registerHooks } from "node:module";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { TextDecoder } from "node:util";
import { APPIMAGE_LICENCE } from "../../config/licensing.mjs";
import { APPIMAGE_BUILDER_ANCHOR } from "./constants/appimage-anchors.mjs";
import { requirePath } from "../../../../shared/repository/filesystem/paths.mjs";

export function appImageBuilderArguments(executable, args) {
  const preload = new URL(import.meta.url);
  preload.searchParams.set(APPIMAGE_LICENCE.routing.preload, "1");

  return ["--import", preload.href, executable, ...args];
}

export function registerAppImageRouting(executable) {
  const { packageName, module } = APPIMAGE_LICENCE.routing;
  const anchor = APPIMAGE_BUILDER_ANCHOR;
  const manifest = findPackageJSON(packageName, pathToFileURL(executable));
  assert.ok(manifest, packageName);

  const target = pathToFileURL(realpathSync(requirePath(join(dirname(manifest), ...module)))).href;
  const binding = new URL("./appimage.mjs", import.meta.url).href;
  const importTemplate = readFileSync(new URL("./templates/javascript/appimage-import.mjs.in", import.meta.url), "utf8");
  const launcher = readFileSync(new URL("./templates/javascript/appimage-launcher.js.in", import.meta.url), "utf8").trimEnd();
  const importStatement = importTemplate.replace("@@binding@@", () => JSON.stringify(binding));

  return registerHooks({
    load(url, context, nextLoad) {
      const result = nextLoad(url, context);
      if (url !== target) return result;

      assert.ok(result.source);
      const source = typeof result.source === "string" ? result.source : new TextDecoder("utf-8", { ignoreBOM: true }).decode(result.source);
      assert.equal(source.split(anchor).length, 2);

      return { ...result, source: `${importStatement}${source.replace(anchor, () => launcher)}` };
    }
  });
}

if (new URL(import.meta.url).searchParams.has(APPIMAGE_LICENCE.routing.preload)) registerAppImageRouting(process.argv[1]);
