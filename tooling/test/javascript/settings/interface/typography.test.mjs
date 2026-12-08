/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../../messages/src/catalog.cjs";
import { DEFAULT_APPEARANCE, restoreAppearance } from "../../fixtures/settings/appearance.fixture.mjs";
import { assertNaturalLog } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { injected } from "../../fixtures/settings/runtime.fixture.mjs";
import { DEFAULT_PRESENTATION, sidebarObserved, UI_SCALE, BASE_FONT_SIZE, DEFAULT_INTERFACE, NUMERIC_FONT_MODES, NUMERIC_FONT_PREFIX, UI_DENSITIES, isInterfaceValues } from "../../fixtures/settings/interface.fixture.mjs";

test(messages.logText("test.settings.interface-scaling"), () => {
  /** @type {{ bridge?: import("../../../../../src/config/ipc/contract.js").DesktopApi }} */
  const exposed = {};
  let effective = 1;
  const zoomWrites = [];
  injected("src/preload/bridge.js", {
    electron: {
      contextBridge: {
        exposeInMainWorld: (_key, api) => {
          exposed.bridge = api;
        }
      },
      ipcRenderer: {},
      webFrame: {
        getZoomFactor: () => effective,
        setZoomFactor: (factor) => {
          zoomWrites.push(factor);
          effective = factor + Number.EPSILON;
        }
      }
    },
    "./subscription": {
      subscribe() {},
      subscribeConfirmation() {}
    }
  });
  const bridge = exposed.bridge;
  assert.ok(bridge);
  assert.equal(bridge.projectUiScale(UI_SCALE.initial), UI_SCALE.initial);
  assert.deepEqual(zoomWrites, []);
  assert.equal(bridge.projectUiScale(125), 125);
  assert.equal(bridge.projectUiScale(125), 125);
  assert.deepEqual(zoomWrites, [1.25]);
  effective = 1.25;
  assert.equal(bridge.projectUiScale(125), 125);
  assert.deepEqual(zoomWrites, [1.25]);
  effective = 1;
  assert.equal(bridge.projectUiScale(125), 125);
  assert.deepEqual(zoomWrites, [1.25, 1.25]);
  assert.equal(bridge.projectUiScale(133), 133);
  assert.equal(bridge.projectUiScale(124), null);
  assert.deepEqual(zoomWrites, [1.25, 1.25, 1.33]);

  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const values = { ...DEFAULT_INTERFACE, uiScale: UI_SCALE.choices.at(-1) };
  const saved = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, typography: values }
  });
  assert.equal(saved.logs.at(-1).message.id, "log.interface.saved");
  assertNaturalLog(saved.logs.at(-1).message);
  assert.deepEqual(application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: initial.appearanceRevision, values: DEFAULT_INTERFACE }), saved);
  const failed = application.confirmInterface({
    presentation: DEFAULT_PRESENTATION,
    sidebar: sidebarObserved,
    revision: saved.appearanceRevision,
    values: { ...values, uiScale: null }
  });
  assert.equal(failed.logs.at(-1).message.id, "log.interface.failed");
  assert.deepEqual(application.confirmInterface({
    presentation: DEFAULT_PRESENTATION,
    sidebar: sidebarObserved,
    revision: saved.appearanceRevision,
    values: { ...values, uiScale: null }
  }), failed);
  const applied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values });
  assert.equal(applied.logs.at(-1).message.id, "log.interface.applied");
  assertNaturalLog(applied.logs.at(-1).message);
  assert.deepEqual(application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values }), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(applied.appearance))), applied.appearance);
  assert.equal(isInterfaceValues({ ...values, uiScale: 200 }), false);
  for (const uiScale of [50, 67, 75, 80, 90, 100, 110, 125, 133, 140, 150, 175]) {
    assert.equal(isInterfaceValues({ ...values, uiScale }), true);
  }
  for (const uiScale of [25, 33]) {
    const typography = { ...values, uiScale, fontSize: BASE_FONT_SIZE.maximum, density: UI_DENSITIES[0] };
    assert.equal(isInterfaceValues(typography), false);
    assert.deepEqual(restoreAppearance({ ...DEFAULT_APPEARANCE, typography }).typography, { ...typography, uiScale: 50 });
  }
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    typography: { ...values, uiScale: 26 }
  }), null);
  assert.equal(isInterfaceValues({ ...values, uiScale: 124 }), false);
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    typography: { ...values, uiScale: 124 }
  }).typography.uiScale, 125);
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    typography: { ...values, uiScale: 200 }
  }).typography.uiScale, 175);
  const legacy = { ...DEFAULT_APPEARANCE };
  delete legacy.typography;
  assert.deepEqual(restoreAppearance(legacy), DEFAULT_APPEARANCE);
});

test(messages.logText("test.settings.interface-font"), () => {
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const values = { ...DEFAULT_INTERFACE, fontFamily: "Inter" };
  const saved = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, typography: values }
  });
  assertNaturalLog(saved.logs.at(-1).message);
  const failed = application.confirmInterface({
    presentation: DEFAULT_PRESENTATION,
    sidebar: sidebarObserved,
    revision: saved.appearanceRevision,
    values: { ...values, fontFamily: null }
  });
  assert.equal(failed.logs.at(-1).message.id, "log.interface.failed");
  const applied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values });
  assert.equal(applied.logs.at(-1).message.id, "log.interface.applied");
  assert.deepEqual(restoreAppearance({
    ...applied.appearance,
    typography: { uiScale: UI_SCALE.initial }
  }).typography, DEFAULT_INTERFACE);
  const customFonts = { ...values, numericFont: `${NUMERIC_FONT_PREFIX}Inter`, fontSize: BASE_FONT_SIZE.maximum };
  const configured = application.setAppearance({
    expectedRevision: applied.appearanceRevision,
    value: { ...applied.appearance, typography: customFonts }
  });
  const confirmed = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: configured.appearanceRevision, values: customFonts });
  const resetFonts = { ...customFonts, fontFamily: DEFAULT_INTERFACE.fontFamily, numericFont: DEFAULT_INTERFACE.numericFont };
  const reset = application.setAppearance({
    expectedRevision: confirmed.appearanceRevision,
    value: { ...confirmed.appearance, typography: resetFonts }
  });
  assert.deepEqual(reset.appearance.typography, resetFonts);
  assert.deepEqual(reset.logs.slice(-2).map(({ message }) => {
    assert.ok(message.id === "log.interface.saved");
    return message.params.setting.id;
  }), ["ui.interface.fontFamily", "ui.interface.numericFont"]);
  const resetApplied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: reset.appearanceRevision, values: resetFonts });
  assert.deepEqual(resetApplied.logs.slice(-2).map(({ message }) => {
    assert.ok(message.id === "log.interface.applied");
    return message.params.setting.id;
  }), ["ui.interface.fontFamily", "ui.interface.numericFont"]);
  for (const entry of resetApplied.logs.slice(-2)) {
    assert.equal(entry.message.id, "log.interface.applied");
    assertNaturalLog(entry.message);
  }
  assert.equal(isInterfaceValues({ ...values, fontFamily: "\n" }), false);
});

test(messages.logText("test.settings.interface-font-size"), () => {
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const values = { ...DEFAULT_INTERFACE, fontSize: BASE_FONT_SIZE.maximum };
  const saved = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, typography: values }
  });
  assertNaturalLog(saved.logs.at(-1).message);
  const applied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values });
  assert.equal(applied.logs.at(-1).message.id, "log.interface.applied");
  assert.equal(applied.appearance.typography.uiScale, initial.appearance.typography.uiScale);
  const resetSize = { ...values, fontSize: BASE_FONT_SIZE.initial };
  const reset = application.setAppearance({
    expectedRevision: applied.appearanceRevision,
    value: { ...applied.appearance, typography: resetSize }
  });
  assert.deepEqual(reset.appearance.typography, resetSize);
  assert.equal(reset.logs.at(-1).message.id, "log.interface.saved");
  assertNaturalLog(reset.logs.at(-1).message);
  const resetApplied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: reset.appearanceRevision, values: resetSize });
  assert.equal(resetApplied.logs.at(-1).message.id, "log.interface.applied");
  assertNaturalLog(resetApplied.logs.at(-1).message);
  assert.equal(isInterfaceValues({ ...values, fontSize: BASE_FONT_SIZE.maximum + BASE_FONT_SIZE.step }), false);
});

test(messages.logText("test.settings.interface-numeric-font"), () => {
  const application = createApplication(fixtureVersion);
  for (const numericFont of [...NUMERIC_FONT_MODES, `${NUMERIC_FONT_PREFIX}Inter`]) {
    const initial = application.snapshot();
    const values = { ...initial.appearance.typography, numericFont };
    const saved = application.setAppearance({
      expectedRevision: initial.appearanceRevision,
      value: { ...initial.appearance, typography: values }
    });
    const applied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values });
    assert.equal(applied.appearance.typography.numericFont, numericFont);
    if (initial.appearance.typography.numericFont !== numericFont) assertNaturalLog(applied.logs.at(-1).message);
  }
  assert.equal(isInterfaceValues({ ...DEFAULT_INTERFACE, numericFont: NUMERIC_FONT_PREFIX }), false);
});

test(messages.logText("test.settings.interface-density"), () => {
  const application = createApplication(fixtureVersion);
  for (const density of UI_DENSITIES) {
    const initial = application.snapshot();
    const values = { ...initial.appearance.typography, density };
    const saved = application.setAppearance({
      expectedRevision: initial.appearanceRevision,
      value: { ...initial.appearance, typography: values }
    });
    const applied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values });
    assert.deepEqual(restoreAppearance(applied.appearance), applied.appearance);
    if (initial.appearance.typography.density !== density) assertNaturalLog(applied.logs.at(-1).message);
  }
  assert.equal(isInterfaceValues({ ...DEFAULT_INTERFACE, density: null }), false);
});
