/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";
import { compositingCases as testData } from "../../fixtures/settings/window/compositing.fixture.mjs";

test(messages.logText("test.settings.compositing"), () => {
  const samples = testData.settingsCompositing;
  const { CHROMIUM_FEATURE_SWITCH, CHROMIUM_COMPOSITING } = load(join(root, "src/constants/chromium.js"));
  const { DESKTOP_PLATFORMS } = load(join(root, "src/constants/desktop-platform.js"));
  const { configureCompositing } = load(join(root, "src/app/startup/compositing.js"));
  const { enabled, disabled } = CHROMIUM_FEATURE_SWITCH;
  const { reuseRenderPasses, bufferQueue, bypassOutdatedSurfaceActivation: activation } = CHROMIUM_COMPOSITING;
  const existing = samples.existing;
  const values = new Map();
  const writes = [];
  const commandLine = {
    getSwitchValue: (name) => values.get(name) ?? "",
    appendSwitch(name, value) {
      values.set(name, value);
      writes.push([name, value]);
    }
  };

  for (const [platform, expected] of [
    [
      DESKTOP_PLATFORMS.mac,
      [activation]
    ],
    [
      DESKTOP_PLATFORMS.windows,
      [reuseRenderPasses, bufferQueue, activation]
    ],
    [
      DESKTOP_PLATFORMS.linux,
      [reuseRenderPasses, activation]
    ]
  ]) {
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
  values.set(disabled, `${bufferQueue},${activation}`);
  configureCompositing(commandLine, DESKTOP_PLATFORMS.windows);
  assert.equal(values.get(enabled), reuseRenderPasses);
});
