/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { COMMANDS } from "../../../tooling/automation/repository/config/commands.mjs";
import { RUST_FORMAT } from "../../../tooling/automation/repository/config/format/rust.mjs";
import { PROJECT_ROOT, MANIFEST_PATH, NATIVE_TEST_ROOT } from "../../../tooling/shared/project/config/paths.mjs";

const formatterEntry = COMMANDS["format:rust"][0][1];
const compact = readFileSync(new URL("./rust/compact.rs.txt", import.meta.url), "utf8");
const expanded = readFileSync(new URL("./rust/expanded.rs.txt", import.meta.url), "utf8");
const invalid = readFileSync(new URL("./rust/invalid.rs.txt", import.meta.url), "utf8");

export const rustFormatCases = Object.freeze({ compact, expanded, invalid, widthArgument: /^max_width=(\d+)$/u, setup: Object.freeze({ temporaryPrefix: "ousia-rust-format-", workspaceFiles: Object.freeze(["tooling/shared/project", "tooling/automation/repository/config/format/rust.mjs", "tooling/automation/repository/rust-source.mjs", "tooling/shared/messages", "tooling/shared/terminal", "src/config/app/data/terminal.json", "src/config/storage/data/paths.json", "rust-toolchain.toml", RUST_FORMAT.configPath, formatterEntry, MANIFEST_PATH]), source: "engine/example.rs", malformedSource: `${NATIVE_TEST_ROOT}/invalid.test.rs`, checkArgument: "check", rustArgument: "rust", editorArguments: Object.freeze(["--run", RUST_FORMAT.editorCommand]) }) });

/** @param {import("node:test").TestContext} t */
export function createRustFormatFixture(t) {
  const { setup } = rustFormatCases;
  const directory = mkdtempSync(join(tmpdir(), setup.temporaryPrefix));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  for (const path of setup.workspaceFiles) {
    const destination = join(directory, path);
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(join(PROJECT_ROOT, path), destination, { recursive: true });
  }

  const source = join(directory, setup.source);
  const malformedSource = join(directory, setup.malformedSource);
  mkdirSync(dirname(source), { recursive: true });
  mkdirSync(dirname(malformedSource), { recursive: true });

  /** @param {string[]} args @param {string} [input] @param {string} [cwd] */
  function run(args, input, cwd = directory) {
    const result = spawnSync(process.execPath, args, { cwd, input, encoding: "utf8" });
    assert.ifError(result.error);
    return result;
  }

  return {
    source,
    malformedSource,
    format: (...args) => run([formatterEntry, setup.rustArgument, ...args]),
    editor: (input) => run([...setup.editorArguments], input, dirname(source))
  };
}
