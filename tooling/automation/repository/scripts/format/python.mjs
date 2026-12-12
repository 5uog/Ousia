/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../shared/messages/cli-language.mjs";

import { readFileSync, writeFileSync } from "node:fs";
import { pythonFiles, withPythonWorkspace } from "../../python-source.mjs";
import { displayProjectPath } from "../../../../shared/project/filesystem/paths.mjs";
import messages from "../../../../shared/messages/catalog.cjs";

const check = process.argv[2] === "check";
const files = pythonFiles();
const changes = withPythonWorkspace((workspace) => {
  const edits = [];

  for (const file of files) {
    const original = readFileSync(file, "utf8");
    let formatted;

    try {
      formatted = workspace.format(original);
    } catch (error) {
      throw new Error(messages.errorText("tooling.format.python.invalid", displayProjectPath(file), String(error)), { cause: error });
    }

    if (original !== formatted) edits.push({ file, formatted });
  }

  return edits;
});

// Validate every candidate before modifying any file.
for (const { file, formatted } of changes) {
  if (check) console.error(messages.errorText("tooling.format.python.layout", displayProjectPath(file)));
  else {
    writeFileSync(file, formatted, "utf8");
    console.log(messages.logText("tooling.format.rewritten", displayProjectPath(file)));
  }
}

if (check) {
  if (changes.length) process.exitCode = 1;
} else console.log(messages.logText("tooling.format.completed", files.length, changes.length));
