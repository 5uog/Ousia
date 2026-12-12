/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../shared/messages/cli-language.mjs";

import assert from "node:assert/strict";
import ts from "typescript";
import { collectFiles, relativeToProject } from "../../../../shared/repository/filesystem/files.mjs";
import { requirePath } from "../../../../shared/repository/filesystem/paths.mjs";
import { run, runChecks } from "../../../../shared/repository/execution/process.mjs";
import { CURRENT_STAGE, STAGES } from "../../../../shared/repository/config/stage.mjs";
import { SOURCE_PATTERN } from "../../config/repository.mjs";
import messages from "../../../../shared/messages/catalog.cjs";
import { SOURCE_ROOTS, TYPESCRIPT_COMPILER, TYPESCRIPT_PROJECTS } from "../../../../shared/repository/config/paths.mjs";

const covered = new Set();
const compiler = requirePath(TYPESCRIPT_COMPILER);

function verifyCoverage() {
  const files = collectFiles([...SOURCE_ROOTS], (file) => SOURCE_PATTERN.test(file));
  const missing = files.map(relativeToProject).filter((file) => !covered.has(file) && (CURRENT_STAGE >= STAGES.desktop || !file.startsWith("src/")));
  assert.deepEqual(missing, [], messages.errorText("tooling.typescript.coverage"));
}

runChecks([...TYPESCRIPT_PROJECTS.map((project) => () => {
  if (CURRENT_STAGE < STAGES.desktop && project !== "tsconfig.tooling.json") return;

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
