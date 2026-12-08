/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../messages/src/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";

test(messages.logText("test.settings.compositing"), () => {
  const { CHROMIUM_FEATURE_SWITCH, CHROMIUM_COMPOSITING } = load(join(root, "src/config/app/desktop/compositing.js"));
  const { DESKTOP_PLATFORMS } = load(join(root, "src/config/app/desktop/platform.js"));
  const { configureCompositing } = load(join(root, "src/app/startup/compositing.js"));
  const { enabled, disabled } = CHROMIUM_FEATURE_SWITCH;
  const { reuseRenderPasses, bufferQueue, bypassOutdatedSurfaceActivation: activation } = CHROMIUM_COMPOSITING;
  const existing = "ExistingFeature<Trial:parameter/value";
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
    writes.length = 0;
    configureCompositing(commandLine, platform);
    assert.deepEqual(writes, [
      [enabled, [existing, ...expected].join(",")]
    ]);
    configureCompositing(commandLine, platform);
    assert.equal(writes.length, 1);

    values.set(enabled, existing);
    values.set(disabled, expected.join(","));
    configureCompositing(commandLine, platform);
    assert.equal(writes.length, 1);

    values.delete(disabled);
    values.set(enabled, [existing, ...expected.map((feature) => `${feature}<Trial:parameter/value`)].join(","));
    configureCompositing(commandLine, platform);
    assert.equal(writes.length, 1);
  }

  values.clear();
  values.set(disabled, `${bufferQueue},${activation}`);
  configureCompositing(commandLine, DESKTOP_PLATFORMS.windows);
  assert.equal(values.get(enabled), reuseRenderPasses);
});
