/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { directoryLayoutError, dockerDirectoryLayoutError, validTestPlacement } from "../../../quality/src/inspection/layout.mjs";
import { DOCKER_PATCH_ROOT, JAVASCRIPT_FIXTURE_ROOT, TEST_ROOT } from "../../../repository/config/paths.mjs";
import { TOOLING_LOG_ROOT } from "../../../repository/config/logging.mjs";
import { FORBIDDEN_TRACKED, PYTHON_TEST_ROOT } from "../../../quality/config/repository.mjs";
import { shouldExcludeDirectory, shouldExcludeFile } from "../../../repository/src/filesystem/file-policy.mjs";
import messages from "../../../messages/src/catalog.cjs";

test(messages.logText("test.repository.layout"), () => {
  assert.equal(directoryLayoutError(["commands.mjs", "commands.json"]), "tooling.architecture.mixed_config");
  assert.equal(directoryLayoutError(["build.mjs", "inventory.ps1"]), "tooling.repository.mixed_languages");
  assert.equal(directoryLayoutError(["build.mjs", "build.sh"]), "tooling.repository.mixed_languages");
  assert.equal(directoryLayoutError(["settings.ts", "settings.tsx"]), "tooling.architecture.mixed_tsx");
  assert.equal(directoryLayoutError(["source.ts"]), null);
  assert.equal(directoryLayoutError(["commands.json"]), null);
  assert.equal(directoryLayoutError(["inventory.ps1"]), null);
  assert.equal(directoryLayoutError(["query.ps1", "install.ps1"]), null);

  assert.equal(dockerDirectoryLayoutError(["config.env", "config.mjs"], 0), "tooling.repository.mixed_extensions");
  assert.equal(dockerDirectoryLayoutError(["config.cjs", "config.mjs"], 0), "tooling.repository.mixed_extensions");
  assert.equal(dockerDirectoryLayoutError(["source.py"], 0), "tooling.repository.single_file_directory");
  assert.equal(dockerDirectoryLayoutError(["source.py"], 1), null);
  assert.equal(dockerDirectoryLayoutError(["archive.py", "verify.py"], 0), null);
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
  const policy = {
    includeHidden: true,
    excludeRules: []
  };
  const source = `src/ui/components/${TOOLING_LOG_ROOT}`;

  assert.equal(shouldExcludeDirectory(TOOLING_LOG_ROOT, TOOLING_LOG_ROOT, policy), true);
  assert.equal(shouldExcludeDirectory(TOOLING_LOG_ROOT, source, policy), false);
  assert.match(`${TOOLING_LOG_ROOT}/run/summary.json`, FORBIDDEN_TRACKED);
  assert.doesNotMatch(`${source}/entry.tsx`, FORBIDDEN_TRACKED);
});

test(messages.logText("test.repository.patch-placement"), () => {
  const policy = {
    includeHidden: true,
    excludeRules: []
  };
  const file = "upstream.patch";
  const path = `${DOCKER_PATCH_ROOT}/${file}`;

  assert.equal(shouldExcludeFile(file, path, policy), false);
  assert.equal(shouldExcludeFile(file, file, policy), true);
  assert.equal(shouldExcludeFile(file, `${DOCKER_PATCH_ROOT}/other/${file}`, policy), true);
  assert.equal(shouldExcludeFile(file, path, {
    ...policy,
    excludeRules: [
    { kind: "ext", value: ".patch" }
  ]
  }), true);
});
