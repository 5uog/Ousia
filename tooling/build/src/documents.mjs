/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { rmSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { format, resolveConfig } from "prettier";
import { BUILD_PATHS } from "../config/paths.mjs";
import { absolute, requirePath } from "../../repository/src/paths.mjs";
import { PRODUCT_NAME, readJson } from "../../repository/src/manifest.mjs";
import { temporaryDirectory } from "../../repository/src/temporary.mjs";

export async function createDocuments() {
  const directory = temporaryDirectory("documents");
  const output = join(directory, "document.cjs");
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
    const input = absolute(`${BUILD_PATHS.rendererInput}/${files.html}`);
    const script = relative(dirname(input), absolute(BUILD_PATHS.renderer)).split(sep).join("/");
    const documents = await require(output).renderDocuments(PRODUCT_NAME, script);
    const entries = await Promise.all(Object.entries(documents).map(async ([file, markup]) => {
      const filepath = absolute(`${BUILD_PATHS.rendererInput}/${file}`);
      const options = await resolveConfig(filepath);
      return [file, await format(markup, { ...options, filepath, parser: "html" })];
    }));

    return Object.fromEntries(entries);
  } finally {
    delete require.cache[output];
    rmSync(directory, { recursive: true, force: true });
  }
}
