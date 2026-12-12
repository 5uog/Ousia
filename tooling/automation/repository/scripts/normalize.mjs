/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { GIT } from "../../../shared/project/config/git.mjs";
import "../../../shared/messages/cli-language.mjs";

import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { TextDecoder } from "node:util";
import { TEXT_ENCODING } from "../../../shared/project/config/format/text.mjs";
import { collectFiles, PROJECT_ROOT, relativeToProject } from "../../../shared/project/filesystem/files.mjs";
import { isBinaryFile, shouldExcludeFile, shouldExcludeDirectory } from "../../../shared/project/filesystem/file-policy.mjs";
import { GENERATED_EXPORT_FILE_NAMES } from "../../../exporter/config/options.mjs";

const require = createRequire(import.meta.url);
const { errorText, logText } = require("../../../shared/messages/catalog.cjs");

const options = {
  includeHidden: true,
  excludeRules: [],
  excludedFileNames: GENERATED_EXPORT_FILE_NAMES
};

const decoder = new TextDecoder(TEXT_ENCODING.name, TEXT_ENCODING.strict);

function gitRepositoryPaths() {
  const result = spawnSync(GIT.command, GIT.tracked, { cwd: PROJECT_ROOT, encoding: "buffer", windowsHide: true });
  if (result.status !== 0) {
    return null;
  }

  return result.stdout.toString("utf8").split("\0").filter(Boolean).map((relativePath) => relativePath.replaceAll("\\", "/"));
}

let repositoryPaths = gitRepositoryPaths();

if (!repositoryPaths) {
  repositoryPaths = collectFiles(["."], () => true).map(relativeToProject);
}

const check = process.argv[2] === "check";
let normalizedFiles = 0;

for (const relativePath of new Set(repositoryPaths)) {
  if (isBinaryFile(relativePath) || shouldExcludeFile(path.basename(relativePath), relativePath, options) || relativePath.split("/").slice(0, -1).some((part, index, parts) => shouldExcludeDirectory(part, parts.slice(0, index + 1).join("/"), options))) {
    continue;
  }

  const absolutePath = path.join(PROJECT_ROOT, relativePath);
  if (!fs.existsSync(absolutePath) || !fs.lstatSync(absolutePath).isFile()) {
    continue;
  }

  const bytes = fs.readFileSync(absolutePath);
  if (bytes.includes(0)) {
    continue;
  }

  let text;

  try {
    text = decoder.decode(bytes);
  } catch {
    continue;
  }

  let normalized = text.replace(/\r\n?/g, "\n");
  if (normalized.length > 0 && !normalized.endsWith("\n")) {
    normalized += "\n";
  }

  if (!bytes.equals(Buffer.from(normalized, "utf8"))) {
    normalizedFiles += 1;
    if (check) console.error(errorText("tooling.format.text.layout", relativePath));
    else fs.writeFileSync(absolutePath, normalized, "utf8");
  }
}

if (check) {
  if (normalizedFiles) process.exitCode = 1;
} else console.log(logText("tooling.normalize_text_files.log_01", () => normalizedFiles));
