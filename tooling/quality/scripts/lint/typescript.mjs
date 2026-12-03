/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import ts from "typescript";
import { collectFiles, relativeToProject } from "../../../repository/src/files.mjs";
import { requirePath } from "../../../repository/src/paths.mjs";
import { run, runChecks } from "../../../repository/src/process.mjs";
import { SOURCE_PATTERN } from "../../config/policy.mjs";
import messages from "../../../messages/index.js";
import { TYPESCRIPT_PROJECTS } from "../../../repository/config/paths.mjs";

const covered = new Set();
const compiler = requirePath("node_modules/typescript/bin/tsc");

function verifyCoverage() {
  const files = collectFiles(["src", "tooling", "tests", "eslint.config.mjs"], (file) => SOURCE_PATTERN.test(file));
  const missing = files.map(relativeToProject).filter((file) => !covered.has(file));
  assert.deepEqual(missing, [], messages.errorText("tooling.typescript.coverage"));
}

runChecks([...TYPESCRIPT_PROJECTS.map((project) => () => {
  const path = requirePath(project);
  const configuration = ts.getParsedCommandLineOfConfigFile(path, {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
      throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
    }
  });
  assert.ok(configuration, path);

  for (const file of configuration.fileNames) covered.add(relativeToProject(file));

  run(process.execPath, [compiler, "-p", path]);
}), verifyCoverage]);
