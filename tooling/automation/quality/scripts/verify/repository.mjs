/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { RUST_FORMAT } from "../../../repository/config/format/rust.mjs";
import { GIT } from "../../../../shared/project/config/git.mjs";
import "../../../../shared/messages/cli-language.mjs";

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, lstatSync, existsSync } from "node:fs";
import { TextDecoder } from "node:util";
import { TEXT_ENCODING } from "../../../../shared/project/config/format/text.mjs";
import { containsSecret } from "../../../../shared/project/secrets.mjs";
import { ASSET_PATHS, PROJECT_ROOT } from "../../../../shared/project/config/paths.mjs";
import { PNG_ASSET_EXTENSION } from "../../../../shared/project/config/image-formats.mjs";
import { readJson } from "../../../../shared/project/metadata/manifest.mjs";
import { absolute, requirePath } from "../../../../shared/project/filesystem/paths.mjs";
import { verified } from "../../../../shared/messages/report.mjs";
import { CURRENT_STAGE, STAGES } from "../../../../shared/project/config/stage.mjs";
import { BUILD_PATHS } from "../../../build/config/paths.mjs";
import { REQUIRED_FILES, STORAGE_REQUIRED_FILES, FORBIDDEN_TRACKED, SOURCE_LOCATIONS, SPDX_HEADER_SPACING } from "../../config/repository.mjs";
import { validDockerResourcePlacement, validTestArea, validTestPlacement, validToolingPlacement } from "../../inspection/layout.mjs";
import { isBinaryFile } from "../../../../shared/project/filesystem/file-policy.mjs";
import messages from "../../../../shared/messages/catalog.cjs";

for (const path of REQUIRED_FILES) requirePath(path);
if (CURRENT_STAGE >= STAGES.desktop) {
  for (const path of [BUILD_PATHS.main, BUILD_PATHS.preload, BUILD_PATHS.splashPreload, BUILD_PATHS.renderer, BUILD_PATHS.splashRenderer, BUILD_PATHS.document, BUILD_PATHS.assetManifest]) requirePath(path);
}

if (CURRENT_STAGE >= STAGES.storage) {
  for (const path of STORAGE_REQUIRED_FILES) requirePath(path);
}

const convertedSources = new Set(Object.values(readJson(BUILD_PATHS.assetManifest)).map((stem) => `${ASSET_PATHS.directory}/${stem}${PNG_ASSET_EXTENSION}`));
const result = spawnSync(GIT.command, GIT.tracked, { cwd: PROJECT_ROOT, encoding: "utf8" });

assert.equal(result.status, 0, result.stderr);

for (const path of new Set(result.stdout.split("\0").filter(Boolean))) {
  assert.ok(!FORBIDDEN_TRACKED.test(path), path);
  assert.ok(!convertedSources.has(path), messages.errorText("tooling.repository.redundant_png", path));

  const absolutePath = absolute(path);
  if (!existsSync(absolutePath)) continue;

  assert.ok(lstatSync(absolutePath).isFile(), path);

  assert.ok(validTestArea(path) && validToolingPlacement(path), messages.errorText("tooling.repository.misplaced", path));
  assert.ok(validDockerResourcePlacement(path), messages.errorText("tooling.repository.misplaced", path));

  const language = SOURCE_LOCATIONS.find(({ pattern }) => pattern.test(path));
  if (language) {
    assert.ok(validTestPlacement(path), messages.errorText("tooling.repository.misplaced", path));
    assert.ok(language.files.some((file) => file === path) || language.roots.some((root) => path.startsWith(`${root}/`)), messages.errorText("tooling.repository.misplaced", path));

    for (const other of SOURCE_LOCATIONS) {
      if (!other.exclusive || other === language) continue;
      assert.ok(!other.roots.some((root) => path.startsWith(`${root}/`)), messages.errorText("tooling.repository.mixed_languages", path));
    }
  }

  if (isBinaryFile(path)) continue;

  const bytes = readFileSync(absolutePath);
  const text = new TextDecoder(TEXT_ENCODING.name, TEXT_ENCODING.strict).decode(bytes);

  assert.ok(!text.includes("\r") && !bytes.subarray(0, TEXT_ENCODING.byteOrderMark.length).equals(Buffer.from(TEXT_ENCODING.byteOrderMark)), path);
  assert.ok(!text.length || text.endsWith("\n"), path);
  assert.ok(!containsSecret(text), path);

  if (language && /\.(?:[cm]?js|[cm]?ts|tsx)$/u.test(path)) assert.match(text, /SPDX-FileCopyrightText:/u, path);
  if (/^(?:\/\*\n \*|\/\/|#) SPDX-FileCopyrightText:/u.test(text)) assert.match(text, SPDX_HEADER_SPACING, messages.errorText("tooling.repository.spdx_spacing", path));
}

assert.match(readFileSync(absolute(".github/workflows/ci.yml"), "utf8"), /permissions:\s*\n\s*contents: read/u);

const editorSettings = readJson(".vscode/settings.json");
assert.deepEqual(editorSettings["rust-analyzer.linkedProjects"], [BUILD_PATHS.native]);
assert.deepEqual(editorSettings["rust-analyzer.rustfmt.overrideCommand"], ["node", "--run", RUST_FORMAT.editorCommand]);

const editorTasks = readJson(".vscode/tasks.json");
const gateTasks = editorTasks.tasks.filter((task) => task.type === "npm" && task.script === "check");
assert.equal(gateTasks.length, 1);

verified("tooling.verify.repository");
