/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../shared/messages/cli-language.mjs";

import { copyFileSync, cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ICON } from "../config/packaging.mjs";
import { BUILD_DIRECTORY_REMOVAL, BUILD_PATHS } from "../config/paths.mjs";
import { RENDERER_BUILD_CONFIG } from "../config/renderer.mjs";
import { absolute, requirePath } from "../../../shared/repository/filesystem/paths.mjs";
import { readJson } from "../../../shared/repository/metadata/manifest.mjs";
import { createDocuments } from "../desktop/documents.mjs";
import { copySoundAssets, verifySoundAssets } from "../desktop/sounds.mjs";
import { buildMetadata } from "../desktop/build-info.mjs";
import { sectionBoundary } from "../../../shared/terminal/render.mjs";
import { runRepositoryCommand } from "../../../shared/repository/execution/commands.mjs";

const main = requirePath(BUILD_PATHS.main);
const preload = requirePath(BUILD_PATHS.preload);
const splashPreload = requirePath(BUILD_PATHS.splashPreload);
const files = readJson(BUILD_PATHS.desktopFiles);

runRepositoryCommand("verify:assets:svg");
runRepositoryCommand("typecheck", true);

const { build } = await import("esbuild");
const { build: buildRenderer } = await import("vite");
const outdir = absolute(BUILD_PATHS.appOutput);
const input = absolute(BUILD_PATHS.rendererInput);

for (const directory of [outdir, input]) {
  rmSync(directory, BUILD_DIRECTORY_REMOVAL);
  mkdirSync(directory, { recursive: true });
}

for (const [entry, name] of [
  [main, files.main],
  [preload, files.preload],
  [splashPreload, files.splashPreload]
]) {
  await build({
    entryPoints: [entry],
    outfile: join(outdir, name),
    bundle: true,
    platform: "node",
    format: "cjs",
    external: ["electron"],
    packages: "external",
    sourcemap: true
  });
}

for (const [file, markup] of Object.entries(await createDocuments())) {
  const target = join(input, file);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, markup, "utf8");
}

cpSync(requirePath(BUILD_PATHS.styles), join(input, files.styleDirectory), { recursive: true });
cpSync(requirePath(BUILD_PATHS.styleDefinitions), join(input, files.styleDirectory, files.styleDefinitionsDirectory), { recursive: true });

cpSync(requirePath(BUILD_PATHS.assets), join(input, files.assets), { recursive: true });
copySoundAssets(join(input, files.assets));
copyFileSync(requirePath(ICON), join(input, files.brand));

sectionBoundary();
await buildRenderer(RENDERER_BUILD_CONFIG);

writeFileSync(join(outdir, files.buildInfo), JSON.stringify(buildMetadata()), "utf8");

cpSync(join(input, files.assets), join(outdir, files.assets), { recursive: true });
verifySoundAssets(join(outdir, files.assets));
copyFileSync(join(input, files.brand), join(outdir, files.brand));
for (const file of [files.html, files.splash, files.splashPreload]) requirePath(`${BUILD_PATHS.appOutput}/${file}`);
