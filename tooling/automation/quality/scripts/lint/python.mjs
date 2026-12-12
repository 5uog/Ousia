/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../messages/cli-language.mjs";

import { readFileSync } from "node:fs";
import { pythonFiles, withPythonWorkspace } from "../../../../repository/python-source.mjs";
import { displayProjectPath } from "../../../../repository/filesystem/paths.mjs";
import messages from "../../../../messages/catalog.cjs";

const violations = withPythonWorkspace((workspace) => {
  let count = 0;

  for (const file of pythonFiles()) {
    const diagnostics = workspace.check(readFileSync(file, "utf8"));

    for (const diagnostic of diagnostics) {
      const { row, column } = diagnostic.start_location;
      console.error(messages.errorText("tooling.lint.python.diagnostic", displayProjectPath(file), row, column, diagnostic.code ?? "", diagnostic.message));
    }

    count += diagnostics.length;
  }

  return count;
});

if (violations) process.exitCode = 1;
