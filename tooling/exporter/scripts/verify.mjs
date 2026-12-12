/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../shared/messages/cli-language.mjs";

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { scanExportFiles } from "../input/scanner.mjs";
import { renderCodeFiles } from "../rendering/renderer.mjs";
import { readFileSync, rmSync, statSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { readExportSource } from "../input/reader.mjs";
import { containsSecret } from "../../shared/repository/secrets.mjs";
import { basename, join } from "node:path";
import { PROJECT_ROOT } from "../../shared/repository/config/paths.mjs";
import { collectFiles, relativeToProject } from "../../shared/repository/filesystem/files.mjs";
import { shouldExcludeFile } from "../../shared/repository/filesystem/file-policy.mjs";
import { PRODUCT_NAME } from "../../shared/repository/config/manifest.mjs";
import { GENERATED_EXPORT_FILE_NAMES, OUTPUT_ROOT, EXPORT_LAYOUT } from "../config/options.mjs";
import { run } from "../../shared/repository/execution/process.mjs";
import messages from "../../shared/messages/catalog.cjs";
import { temporaryDirectory } from "../../shared/repository/filesystem/temporary.mjs";

const temp = temporaryDirectory("export");
const output = join(temp, "root.md");

try {
  const external = run(process.execPath, [join(PROJECT_ROOT, "tooling/exporter/scripts/run.mjs"), "root", "--include-hidden", "--format", "both", "--fail-on-unreadable", "--output", output], { encoding: "utf8", stdio: "pipe" });
  assert.equal(external.stdout.trim(), messages.logText("exportWritten", output));

  const policy = {
    includeHidden: true,
    excludeRules: [],
    excludedFileNames: GENERATED_EXPORT_FILE_NAMES
  };
  const decoded = (path) => readExportSource(path, statSync(path).size);

  const expected = new Map(collectFiles(["."], (path) => {
    if (shouldExcludeFile(basename(path), relativeToProject(path), policy)) return false;

    const value = decoded(path);
    return value === null || !containsSecret(value);
  }).map((path) => [relativeToProject(path), path]));
  const lines = readFileSync(output, "utf8").split("\n");

  assert.equal(lines[0], messages.logText("tooling.export.title", PRODUCT_NAME));
  assert.ok(lines.includes(messages.logText("tooling.export.total", expected.size)), output);

  const treeHeading = lines.indexOf(messages.logText("tooling.export.tree"));
  const filesHeading = lines.indexOf(messages.logText("tooling.export.files"));

  assert.ok(treeHeading >= 0 && filesHeading > treeHeading, output);
  assert.equal(lines[treeHeading + 2], "```text", output);

  const treeEnd = lines.indexOf("```", treeHeading + 3);

  assert.ok(treeEnd > treeHeading + 3 && treeEnd < filesHeading, output);
  assert.equal(lines[treeHeading + 3], "./", output);

  const treeFiles = new Set();
  const parents = [];

  for (const line of lines.slice(treeHeading + 4, treeEnd)) {
    const match = /^((?:│ {3}| {4})*)(?:├── |└── )(.+)$/u.exec(line);

    assert.ok(match, line);
    const depth = match[1].length / EXPORT_LAYOUT.treeIndentWidth;
    assert.ok(depth <= parents.length, line);

    parents.length = depth;
    const name = match[2];
    if (name.endsWith("/")) parents.push(name.slice(0, -1));
    else {
      const path = [...parents, name].join("/");
      assert.ok(expected.has(path) && !treeFiles.has(path), path);
      treeFiles.add(path);
    }
  }

  assert.equal(treeFiles.size, expected.size, output);

  const seen = new Set();
  let index = filesHeading + 1;

  while (index < lines.length) {
    if (lines[index] === "") {
      index++;
      continue;
    }

    const marker = /^`FILE: ([^`]+)`$/u.exec(lines[index++]);
    assert.ok(marker, output);

    const path = marker[1];
    assert.ok(expected.has(path) && !seen.has(path), path);
    seen.add(path);

    const source = expected.get(path);
    const size = statSync(source).size;

    const text = decoded(source);
    if (text === null) {
      assert.equal(lines[index++], "", path);
      assert.equal(lines[index++], messages.logText("tooling.export.binary", size), path);
      continue;
    }

    const opening = /^(`{3,})[a-z0-9]*$/u.exec(lines[index++]);
    assert.ok(opening, path);

    const closing = lines.indexOf(opening[1], index);
    assert.ok(closing >= index, path);

    const value = lines.slice(index, closing).join("\n");
    index = closing + 1;
    const lacksNewline = lines[index] === "<!-- ousia-export: final-newline=false -->";
    if (lacksNewline) index++;
    const restored = Buffer.from(value + (lacksNewline ? "" : "\n"), "utf8");

    assert.deepEqual(restored, readFileSync(source), path);
    assert.equal(lines[index++], `<!-- ousia-export: bytes=${restored.length}; sha256=${createHash("sha256").update(restored).digest("hex")} -->`, path);
  }

  assert.equal(seen.size, expected.size, output);

  for (const format of ["tree", "code"]) {
    const destination = join(temp, `${format}.md`);
    const args = [join(PROJECT_ROOT, "tooling/exporter/scripts/run.mjs"), "root", "--include-hidden", "--format", format, "--output", destination];

    run(process.execPath, args);

    const original = readFileSync(destination);
    const headings = original.toString("utf8").split("\n");

    assert.equal(headings.includes(messages.logText("tooling.export.tree")), format === "tree");
    assert.equal(headings.includes(messages.logText("tooling.export.files")), format === "code");

    const refused = spawnSync(process.execPath, args, { stdio: "ignore" });
    assert.notEqual(refused.status, 0);
    assert.deepEqual(readFileSync(destination), original);

    run(process.execPath, [...args, "--overwrite"]);
    assert.deepEqual(readFileSync(destination), original);
  }

  mkdirSync(OUTPUT_ROOT, { recursive: true });
  const local = mkdtempSync(join(OUTPUT_ROOT, "verify-"));

  try {
    for (const language of ["en", "ja"]) {
      const destination = join(local, `${language}.md`);
      const expected = relativeToProject(destination);
      const args = [join(PROJECT_ROOT, "tooling/exporter/scripts/run.mjs"), "src", "--format", "tree", "--lang", language, "--output", destination];
      const catalog = messages.forLanguage(language);
      const result = run(process.execPath, args, { encoding: "utf8", stdio: "pipe" });
      assert.equal(result.stdout.trim(), catalog.logText("exportWritten", expected));
      assert.ok(statSync(join(PROJECT_ROOT, expected)).isFile());

      const refused = spawnSync(process.execPath, args, { cwd: PROJECT_ROOT, encoding: "utf8" });
      assert.notEqual(refused.status, 0);
      assert.ok(refused.stderr.includes(catalog.errorText("outputExists", expected)));
    }
  } finally {
    rmSync(local, { recursive: true, force: true });
  }

  const fixture = "α```````\n末尾";
  const block = renderCodeFiles([
    { relativePath: "fixture.md", binary: false, text: fixture, sizeBytes: Buffer.byteLength(fixture) }
  ], { language: "en", maxBytes: "unlimited" });

  assert.ok(block.includes("````````md\n"));
  assert.ok(block.includes("<!-- ousia-export: final-newline=false -->"));
  assert.ok(block.includes(`sha256=${createHash("sha256").update(fixture).digest("hex")}`));

  const relocated = join(temp, "Ousia-files-fixture");
  mkdirSync(join(relocated, "objects"), { recursive: true });
  writeFileSync(join(relocated, "objects", "record"), "private data");

  assert.ok(scanExportFiles(temp, ".", { ...policy, language: "en", failOnUnreadable: true }).every((file) => !file.relativePath.startsWith("Ousia-files-")));
  console.log(messages.logText("tooling.verify.exporter"));
} finally {
  rmSync(temp, { recursive: true, force: true });
}
