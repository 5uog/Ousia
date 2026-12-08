/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { directoryLayoutError, validTestPlacement } from "../../../quality/src/layout.mjs";
import { JAVASCRIPT_FIXTURE_ROOT, TEST_ROOT, QUALITY_LOG_PATH } from "../../../repository/config/paths.mjs";
import { FORBIDDEN_TRACKED } from "../../../quality/config/policy.mjs";
import { shouldExcludeDirectory } from "../../../repository/src/file-policy.mjs";
import messages from "../../../messages/src/catalog.cjs";

test(messages.logText("test.repository.layout"), () => {
  assert.equal(directoryLayoutError(["commands.mjs", "commands.json"], false, false), "tooling.architecture.mixed_config");
  assert.equal(directoryLayoutError(["build.mjs", "inventory.ps1"], false, false), "tooling.repository.mixed_languages");
  assert.equal(directoryLayoutError(["build.mjs", "build.sh"], false, false), "tooling.repository.mixed_languages");
  assert.equal(directoryLayoutError(["settings.ts", "settings.tsx"], false, true), "tooling.architecture.mixed_tsx");
  assert.equal(directoryLayoutError(["source.ts"], false, true), "tooling.architecture.singleton");
  assert.equal(directoryLayoutError(["source.ts"], true, true), null);
  assert.equal(directoryLayoutError(["commands.json"], false, false), null);
  assert.equal(directoryLayoutError(["inventory.ps1"], false, false), null);
  assert.equal(directoryLayoutError(["query.ps1", "install.ps1"], false, true), null);
});

test(messages.logText("test.repository.fixture-layout"), () => {
  assert.equal(validTestPlacement(`${TEST_ROOT}/javascript/settings.fixture.mjs`), false);
  assert.equal(validTestPlacement(`${JAVASCRIPT_FIXTURE_ROOT}/settings.test.mjs`), false);
  assert.equal(validTestPlacement(`${JAVASCRIPT_FIXTURE_ROOT}/settings.fixture.mjs`), true);
  assert.equal(validTestPlacement(`${JAVASCRIPT_FIXTURE_ROOT}/quality/command.fixture.mjs`), true);
  assert.equal(validTestPlacement(`${TEST_ROOT}/javascript/quality/layout.test.mjs`), true);
  assert.equal(validTestPlacement(`${TEST_ROOT}/native/compatibility.test.rs`), true);
  assert.equal(validTestPlacement("tooling/build/src/settings.fixture.mjs"), false);
  assert.equal(validTestPlacement("tooling/build/src/settings.mjs"), true);
});

test(messages.logText("test.repository.log-placement"), () => {
  const policy = {
    includeHidden: true,
    excludeRules: []
  };
  const source = `src/ui/components/${QUALITY_LOG_PATH}`;

  assert.equal(shouldExcludeDirectory(QUALITY_LOG_PATH, QUALITY_LOG_PATH, policy), true);
  assert.equal(shouldExcludeDirectory(QUALITY_LOG_PATH, source, policy), false);
  assert.match(`${QUALITY_LOG_PATH}/run/summary.json`, FORBIDDEN_TRACKED);
  assert.doesNotMatch(`${source}/entry.tsx`, FORBIDDEN_TRACKED);
});
