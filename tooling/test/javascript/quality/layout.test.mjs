/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { directoryLayoutError, dockerDirectoryLayoutError, validTestPlacement } from "../../../quality/src/inspection/layout.mjs";
import { JAVASCRIPT_FIXTURE_ROOT, TEST_ROOT } from "../../../repository/config/paths.mjs";
import { TOOLING_LOG_ROOT } from "../../../repository/config/logging.mjs";
import { FORBIDDEN_TRACKED, PYTHON_TEST_ROOT } from "../../../quality/config/repository.mjs";
import { shouldExcludeDirectory } from "../../../repository/src/filesystem/file-policy.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { layoutCases as testData } from "../fixtures/quality/layout.fixture.mjs";

test(messages.logText("test.repository.layout"), () => {
  const samples = testData.repositoryLayout;
  assert.equal(directoryLayoutError(samples.directoryLayoutError()), samples.expectedDirectoryLayoutError);
  assert.equal(directoryLayoutError(samples.directoryLayoutError2()), samples.expectedDirectoryLayoutErrorToolingRepositoryMixedLanguages);
  assert.equal(directoryLayoutError(samples.directoryLayoutError3()), samples.expectedDirectoryLayoutErrorToolingRepositoryMixedLanguages);
  assert.equal(directoryLayoutError(samples.directoryLayoutError4()), samples.expectedDirectoryLayoutErrorToolingArchitectureMixedTsx);
  assert.equal(directoryLayoutError(samples.directoryLayoutError5()), null);
  assert.equal(directoryLayoutError(samples.directoryLayoutError6()), null);
  assert.equal(directoryLayoutError(samples.directoryLayoutError7()), null);
  assert.equal(directoryLayoutError(samples.directoryLayoutError8()), null);

  assert.equal(dockerDirectoryLayoutError(samples.dockerDirectoryLayoutError(), samples.dockerDirectoryLayoutErrorSecond), samples.expectedDockerDirectoryLayoutError);
  assert.equal(dockerDirectoryLayoutError(samples.dockerDirectoryLayoutError2(), samples.dockerDirectoryLayoutErrorSecond), samples.expectedDockerDirectoryLayoutError);
  assert.equal(dockerDirectoryLayoutError(samples.dockerDirectoryLayoutError3(), samples.dockerDirectoryLayoutErrorSecond), samples.expectedDockerDirectoryLayoutErrorToolingRepositorySingleFileDirectory);
  assert.equal(dockerDirectoryLayoutError(samples.dockerDirectoryLayoutError3(), samples.dockerDirectoryLayoutErrorSecondValue1), null);
  assert.equal(dockerDirectoryLayoutError(samples.dockerDirectoryLayoutError4(), samples.dockerDirectoryLayoutErrorSecond), null);
});

test(messages.logText("test.repository.fixture-layout"), () => {
  assert.equal(validTestPlacement(`${TEST_ROOT}/javascript/settings.fixture.mjs`), false);
  assert.equal(validTestPlacement(`${JAVASCRIPT_FIXTURE_ROOT}/settings.test.mjs`), false);
  assert.equal(validTestPlacement(`${JAVASCRIPT_FIXTURE_ROOT}/settings.fixture.mjs`), true);
  assert.equal(validTestPlacement(`${JAVASCRIPT_FIXTURE_ROOT}/quality/command.fixture.mjs`), true);
  assert.equal(validTestPlacement(`${TEST_ROOT}/javascript/quality/layout.test.mjs`), true);
  assert.equal(validTestPlacement(`${TEST_ROOT}/native/compatibility.test.rs`), true);
  assert.equal(validTestPlacement(`${PYTHON_TEST_ROOT}/fixtures.py`), true);
  assert.equal(validTestPlacement(`${PYTHON_TEST_ROOT}/image.test.py`), true);
  assert.equal(validTestPlacement(`${PYTHON_TEST_ROOT}/unclassified.py`), false);
  assert.equal(validTestPlacement("tooling/docker/src/oci/fixtures.py"), false);
  assert.equal(validTestPlacement("tooling/build/src/settings.fixture.mjs"), false);
  assert.equal(validTestPlacement("tooling/build/src/settings.mjs"), true);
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
