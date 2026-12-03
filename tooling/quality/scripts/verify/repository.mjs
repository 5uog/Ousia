/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, lstatSync, existsSync } from "node:fs";
import { TextDecoder } from "node:util";
import { fileURLToPath } from "node:url";
import { PROJECT_ROOT } from "../../../repository/config/paths.mjs";
import { readJson } from "../../../repository/src/manifest.mjs";
import { absolute, requirePath } from "../../../repository/src/paths.mjs";
import { verified } from "../../../messages/src/report.mjs";
import { REQUIRED_FILES, FORBIDDEN_TRACKED, SOURCE_LOCATIONS } from "../../config/policy.mjs";
import { isBinaryFile } from "../../../repository/src/file-policy.mjs";
import { relativeToProject } from "../../../repository/src/files.mjs";
import messages from "../../../messages/index.js";

for (const path of REQUIRED_FILES) requirePath(path);

const result = spawnSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], { cwd: PROJECT_ROOT, encoding: "utf8" });

assert.equal(result.status, 0, result.stderr);

for (const path of new Set(result.stdout.split("\0").filter(Boolean))) {
  assert.ok(!FORBIDDEN_TRACKED.test(path), path);
  const absolutePath = absolute(path);
  if (!existsSync(absolutePath)) continue;

  assert.ok(lstatSync(absolutePath).isFile(), path);
  const language = SOURCE_LOCATIONS.find(({ pattern }) => pattern.test(path));
  if (language) {
    assert.ok(language.files.some((file) => file === path) || language.roots.some((root) => path.startsWith(`${root}/`)), messages.errorText("tooling.repository.misplaced", path));

    for (const other of SOURCE_LOCATIONS) {
      if (!other.exclusive || other === language) continue;
      assert.ok(!other.roots.some((root) => path.startsWith(`${root}/`)), messages.errorText("tooling.repository.mixed_languages", path));
    }
  }
  if (isBinaryFile(path)) continue;

  const bytes = readFileSync(absolutePath);
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  assert.ok(!text.includes("\r") && !bytes.subarray(0, 3).equals(Buffer.from([239, 187, 191])), path);
  assert.ok(!text.length || text.endsWith("\n"), path);
  assert.ok(!/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/u.test(text.replaceAll("\\", "")) || path === relativeToProject(fileURLToPath(import.meta.url)), path);
}

assert.match(readFileSync(absolute(".github/workflows/ci.yml"), "utf8"), /permissions:\s*\n\s*contents: read/u);
const editorTasks = readJson(".vscode/tasks.json");
const gateTasks = editorTasks.tasks.filter((task) => task.type === "npm" && task.script === "check");
assert.equal(gateTasks.length, 1);
verified("tooling.verify.repository");
