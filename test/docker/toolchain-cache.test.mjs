/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { DEPENDENCY_DIRECTORY } from "../../tooling/shared/repository/config/paths.mjs";
import messages from "../../tooling/shared/messages/catalog.cjs";
import { toolchainCacheCases as testData, createToolchainCacheFixture, bootstrap, verifier } from "./fixtures/toolchain/toolchain-cache.fixture.mjs";

test(messages.logText("test.docker.fresh_cache"), (context) => {
  const samples = testData.dockerFreshCache;
  const { cache, deps, downloads, run } = createToolchainCacheFixture(context);
  assert.deepEqual(readdirSync(cache), samples.expectedEmptyCacheEntries());

  const started = run(bootstrap);
  assert.equal(started.status, 0, started.stderr);
  assert.equal(started.stdout, samples.expectedBootstrapOutput);
  assert.deepEqual(readdirSync(cache), samples.expectedRegisteredCacheEntries());

  writeFileSync(join(deps, samples.dependencyMarkerFilename), samples.installedDependencyMarker);
  assert.equal(run(verifier).status, 0);

  writeFileSync(downloads, `${readFileSync(downloads, "utf8")}\n`);
  assert.notEqual(run(verifier).status, 0);
});

test(messages.logText("test.docker.unregistered_cache"), (context) => {
  const samples = testData.dockerUnregisteredCache;
  const { cache, deps, run } = createToolchainCacheFixture(context);
  writeFileSync(join(deps, samples.dependencyMarkerFilename), samples.unregisteredDependencyMarker);

  const rejected = run(bootstrap);
  assert.notEqual(rejected.status, 0);
  assert.equal(rejected.stderr.trim(), join(DEPENDENCY_DIRECTORY, samples.dependencyMarkerFilename));
  assert.equal(readFileSync(join(cache, samples.cacheRegistrationFilename), "utf8"), samples.expectedRejectedRegistration);
  assert.equal(readFileSync(join(deps, samples.dependencyMarkerFilename), "utf8"), samples.expectedUnregisteredDependencyMarker);
});
