/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../tooling/messages/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";
import { compositingCases as testData } from "../../fixtures/settings/window/compositing.fixture.mjs";
import { createCommandLineMock } from "../../mocks/compositing.mock.mjs";

test(messages.logText("test.settings.compositing"), () => {
  const samples = testData.settingsCompositing;
  const { configureCompositing } = load(join(root, "src/app/startup/compositing.js"));
  const { enabled, disabled, existing } = samples;
  const { values, writes, commandLine } = createCommandLineMock(samples.emptySwitch);

  for (const { platform, expected } of samples.platforms) {
    values.clear();
    values.set(enabled, existing);
    writes.length = samples.emptyWriteCount;
    configureCompositing(commandLine, platform);
    assert.deepEqual(writes, [
      [enabled, [existing, ...expected].join(samples.join)]
    ]);
    configureCompositing(commandLine, platform);
    assert.equal(writes.length, samples.expectedWriteCount);

    values.set(enabled, existing);
    values.set(disabled, expected.join(samples.join));
    configureCompositing(commandLine, platform);
    assert.equal(writes.length, samples.expectedWriteCount);

    values.delete(disabled);
    values.set(enabled, [existing, ...expected.map((feature) => `${feature}${samples.trialSuffix}`)].join(samples.join));
    configureCompositing(commandLine, platform);
    assert.equal(writes.length, samples.expectedWriteCount);
  }

  values.clear();
  values.set(disabled, samples.partialDisable.disabled);
  configureCompositing(commandLine, samples.partialDisable.platform);
  assert.equal(values.get(enabled), samples.partialDisable.expected);
});
