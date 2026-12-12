/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { RUST_FORMAT } from "./config/format/rust.mjs";
import { NATIVE_SOURCE_ROOTS } from "../../shared/project/config/paths.mjs";
import { collectFiles } from "../../shared/project/filesystem/files.mjs";
import { requirePath } from "../../shared/project/filesystem/paths.mjs";
import { runRustfmt } from "../../shared/project/execution/cargo.mjs";
import messages from "../../shared/messages/catalog.cjs";

export function rustFiles() {
  return collectFiles([...NATIVE_SOURCE_ROOTS], (file) => RUST_FORMAT.sourcePattern.test(file));
}

/** @param {string} source */
export function rustFormatArguments(source) {
  const configPath = requirePath(RUST_FORMAT.configPath);
  const match = readFileSync(configPath, "utf8").match(RUST_FORMAT.indentSetting);
  const indentWidth = Number(match?.[1]);
  if (!Number.isSafeInteger(indentWidth) || indentWidth <= 0) throw new Error(messages.errorText("tooling.format.rust.config", RUST_FORMAT.configPath));

  // Rustfmt requires a numeric width. The budget covers the entire input, including a separator and indentation level per byte; it is not a per-line style threshold.
  const bytes = Buffer.byteLength(source) + 1;
  const budget = bytes * (indentWidth + RUST_FORMAT.separatorWidth + 1);
  if (!Number.isSafeInteger(budget)) throw new Error(messages.errorText("tooling.format.rust.config", RUST_FORMAT.configPath));

  return ["--config-path", configPath, "--config", `max_width=${budget}`, "--emit", "stdout"];
}

/** @param {string} source */
export function formatRustSource(source) {
  /** @param {string} text */
  function format(text) {
    return runRustfmt(rustFormatArguments(text), {
      input: text,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "inherit"]
    }).stdout;
  }

  const formatted = format(source);

  if (source.trim() && !formatted.trim()) throw new Error(messages.errorText("tooling.format.rust.empty"));
  if (formatted !== source && format(formatted) !== formatted) throw new Error(messages.errorText("tooling.format.rust.unstable"));

  return formatted;
}
