/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { basename, join } from "node:path";
import { collectFiles, relativeToProject } from "../../repository/src/files.mjs";
import { MANIFEST_PATH, LOCK_PATH, TYPESCRIPT_PROJECTS } from "../../repository/config/paths.mjs";

import { shouldExcludeFile } from "../../repository/src/file-policy.mjs";
import { buildMetadata } from "../../build/src/build-info.mjs";

export function writeJson(directory, name, data) {
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, name), `${JSON.stringify(data, null, 2)}\n`);
}

export function sourceIdentity() {
  const roots = ["src", "engine", "resources", "tooling", MANIFEST_PATH, LOCK_PATH, "vite.config.ts", "tsconfig.json", ...TYPESCRIPT_PROJECTS, "rust-toolchain.toml"];
  const files = collectFiles(roots, (path) => !shouldExcludeFile(basename(path), relativeToProject(path), { includeHidden: true })).map((path) => ({ path: relativeToProject(path), sha256: createHash("sha256").update(readFileSync(path)).digest("hex") }));
  const sha256 = createHash("sha256").update(JSON.stringify(files)).digest("hex");
  const { gitCommit, sourceDirty } = buildMetadata();
  return { sha256, files, gitCommit, sourceDirty };
}

export function diagnostic(error) {
  return error instanceof Error ? { name: error.name, message: error.message, stack: error.stack } : { message: String(error) };
}
