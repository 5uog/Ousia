/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { requirePath } from "../../tooling/shared/project/filesystem/paths.mjs";
import ts from "typescript";
import { SQL_LITERAL_PATTERN } from "../../tooling/automation/quality/config/architecture.mjs";
import { containsEmbeddedSql } from "../../tooling/automation/quality/inspection/sql.mjs";
import { directoryLayoutError, dockerDirectoryLayoutError, validDockerResourcePlacement, validTestArea, validTestPlacement, validToolingPlacement } from "../../tooling/automation/quality/inspection/layout.mjs";
import { TOOLING_LOG_ROOT } from "../../tooling/shared/project/config/logging.mjs";
import { FORBIDDEN_TRACKED } from "../../tooling/automation/quality/config/repository.mjs";
import { shouldExcludeDirectory } from "../../tooling/shared/project/filesystem/file-policy.mjs";
import messages from "../../tooling/shared/messages/catalog.cjs";
import { layoutCases as testData } from "./fixtures/layout.fixture.mjs";

test(messages.logText("test.repository.layout"), () => {
  const samples = testData.repositoryLayout;
  assert.equal(directoryLayoutError(samples.mixedConfigFormats()), samples.expectedDirectoryLayoutError);
  assert.equal(directoryLayoutError(samples.javascriptAndPowershell()), samples.expectedDirectoryLayoutErrorToolingRepositoryMixedLanguages);
  assert.equal(directoryLayoutError(samples.javascriptAndShell()), samples.expectedDirectoryLayoutErrorToolingRepositoryMixedLanguages);
  assert.equal(directoryLayoutError(samples.typescriptAndTsx()), samples.expectedDirectoryLayoutErrorToolingArchitectureMixedTsx);
  assert.equal(directoryLayoutError(samples.singleTypescriptSource()), null);
  assert.equal(directoryLayoutError(samples.singleJsonConfig()), null);
  assert.equal(directoryLayoutError(samples.singlePowershellScript()), null);
  assert.equal(directoryLayoutError(samples.pairedPowershellScripts()), null);

  assert.equal(dockerDirectoryLayoutError(samples.environmentAndJavascript(), samples.noChildDirectories), samples.expectedDockerDirectoryLayoutError);
  assert.equal(dockerDirectoryLayoutError(samples.commonjsAndEsm(), samples.noChildDirectories), samples.expectedDockerDirectoryLayoutError);
  assert.equal(dockerDirectoryLayoutError(samples.singletonPythonSource(), samples.noChildDirectories), samples.expectedDockerDirectoryLayoutErrorToolingRepositorySingleFileDirectory);
  assert.equal(dockerDirectoryLayoutError(samples.singletonPythonSource(), samples.permittedSingletonChildCount), null);
  assert.equal(dockerDirectoryLayoutError(samples.pairedPythonSources(), samples.noChildDirectories), null);
});

test(messages.logText("test.repository.fixture-layout"), () => {
  for (const [path, expected] of testData.testAreaPlacement()) assert.equal(validTestArea(path), expected);
  for (const [path, expected] of testData.toolingPlacement()) assert.equal(validToolingPlacement(path), expected);
  for (const [path, expected] of testData.fixturePlacement()) assert.equal(validTestPlacement(path), expected);
  for (const [path, expected] of testData.dockerResourcePlacement()) assert.equal(validDockerResourcePlacement(path), expected);
});

test(messages.logText("test.repository.sql-placement"), () => {
  const samples = testData.sqlPlacement;
  const source = (text) => ts.createSourceFile(samples.sourceName, text, ts.ScriptTarget.Latest, true);

  for (const relative of samples.statements()) {
    const statement = readFileSync(requirePath(relative), "utf8");
    assert.match(statement, SQL_LITERAL_PATTERN);
    assert.equal(containsEmbeddedSql(source(JSON.stringify(statement)), true), true);
  }
  for (const literal of samples.ordinaryLiterals()) assert.equal(containsEmbeddedSql(source(JSON.stringify(literal)), true), false);
  for (const command of samples.transactionCommands()) {
    assert.equal(containsEmbeddedSql(source(`[${JSON.stringify(command)}]`), true), false);
    assert.equal(containsEmbeddedSql(source(`db.exec(${JSON.stringify(command)})`), true), true);
  }
});

test(messages.logText("test.repository.log-placement"), () => {
  const samples = testData.repositoryLogPlacement;
  const policy = samples.policy();
  const source = `src/ui/components/${TOOLING_LOG_ROOT}`;

  assert.equal(shouldExcludeDirectory(TOOLING_LOG_ROOT, TOOLING_LOG_ROOT, policy), true);
  assert.equal(shouldExcludeDirectory(TOOLING_LOG_ROOT, source, policy), false);
  assert.match(`${TOOLING_LOG_ROOT}/run/summary.json`, FORBIDDEN_TRACKED);
  assert.doesNotMatch(`${source}/entry.tsx`, FORBIDDEN_TRACKED);
});
