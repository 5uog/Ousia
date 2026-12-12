/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../shared/messages/cli-language.mjs";

import { readFileSync, writeFileSync } from "node:fs";
import { formatRustSource, rustFiles } from "../../rust-source.mjs";
import { displayProjectPath } from "../../../../shared/project/filesystem/paths.mjs";
import messages from "../../../../shared/messages/catalog.cjs";

const [language, mode] = process.argv.slice(2);

if (language !== "rust") throw new RangeError(messages.errorText("tooling.invalid", language));
if (mode !== undefined && mode !== "check" && mode !== "stdin") throw new RangeError(messages.errorText("tooling.invalid", mode));

if (mode === "stdin") process.stdout.write(formatRustSource(readFileSync(process.stdin.fd, "utf8")));
else {
  const files = rustFiles();
  const changes = [];

  for (const file of files) {
    const original = readFileSync(file, "utf8");
    let formatted;

    try {
      formatted = formatRustSource(original);
    } catch (error) {
      throw new Error(messages.errorText("tooling.format.rust.invalid", displayProjectPath(file), String(error)), { cause: error });
    }

    if (original !== formatted) changes.push({ file, formatted });
  }

  // Validate every candidate before modifying any file.
  for (const { file, formatted } of changes) {
    if (mode === "check") console.error(messages.errorText("tooling.format.rust.layout", displayProjectPath(file)));
    else {
      writeFileSync(file, formatted, "utf8");
      console.log(messages.logText("tooling.format.rewritten", displayProjectPath(file)));
    }
  }

  if (mode === "check") {
    if (changes.length) process.exitCode = 1;
  } else console.log(messages.logText("tooling.format.completed", files.length, changes.length));
}
