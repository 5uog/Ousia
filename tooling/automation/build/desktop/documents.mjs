/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { rmSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { format, resolveConfig } from "prettier";
import { BUILD_DIRECTORY_REMOVAL, BUILD_PATHS, BUILD_DOCUMENT } from "../config/paths.mjs";
import { absolute, requirePath } from "../../../shared/repository/filesystem/paths.mjs";
import { readJson } from "../../../shared/repository/metadata/manifest.mjs";
import { PRODUCT_NAME } from "../../../shared/repository/config/manifest.mjs";
import { temporaryDirectory } from "../../../shared/repository/filesystem/temporary.mjs";

export async function createDocuments() {
  const directory = temporaryDirectory(BUILD_DOCUMENT.temporaryScope);
  const output = join(directory, BUILD_DOCUMENT.output);
  const require = createRequire(import.meta.url);

  try {
    await build({
      entryPoints: [requirePath(BUILD_PATHS.document)],
      outfile: output,
      bundle: true,
      platform: "node",
      format: "cjs"
    });

    const files = readJson(BUILD_PATHS.desktopFiles);

    function scriptPath(file, renderer) {
      const input = absolute(`${BUILD_PATHS.rendererInput}/${file}`);
      return relative(dirname(input), absolute(renderer)).split(sep).join("/");
    }

    const scripts = { desktop: scriptPath(files.html, BUILD_PATHS.renderer), splash: scriptPath(files.splash, BUILD_PATHS.splashRenderer) };
    const documents = await require(output).renderDocuments(PRODUCT_NAME, scripts);
    const entries = await Promise.all(Object.entries(documents).map(async ([file, markup]) => {
      const filepath = absolute(`${BUILD_PATHS.rendererInput}/${file}`);
      const options = await resolveConfig(filepath);
      return [file, await format(markup, { ...options, filepath, parser: "html" })];
    }));

    return Object.fromEntries(entries);
  } finally {
    delete require.cache[output];
    rmSync(directory, BUILD_DIRECTORY_REMOVAL);
  }
}
