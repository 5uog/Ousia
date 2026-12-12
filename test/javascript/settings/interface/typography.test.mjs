/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { DEFAULT_APPEARANCE, restoreAppearance } from "../../fixtures/settings/appearance.fixture.mjs";
import { assertNaturalLog } from "../../helpers/diagnostic-assertions.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { injected } from "../../fixtures/settings/runtime.fixture.mjs";
import { DEFAULT_PRESENTATION, sidebarObserved, UI_SCALE, BASE_FONT_SIZE, DEFAULT_INTERFACE, NUMERIC_FONT_MODES, NUMERIC_FONT_PREFIX, UI_DENSITIES, isInterfaceValues } from "../../fixtures/settings/interface.fixture.mjs";
import { typographyCases as testData } from "../../fixtures/settings/interface/typography.fixture.mjs";

test(messages.logText("test.settings.interface-scaling"), () => {
  const samples = testData.settingsInterfaceScaling;
  /** @type {{ bridge?: import("../../../../src/config/ipc/schemas/contract.js").DesktopApi }} */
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
      ipcRenderer: samples.ipcRenderer(),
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
  assert.deepEqual(zoomWrites, samples.expectedZoomWrites());
  assert.equal(bridge.projectUiScale(samples.projectUiScale), samples.expectedProjectUiScale);
  assert.equal(bridge.projectUiScale(samples.projectUiScale), samples.expectedProjectUiScale);
  assert.deepEqual(zoomWrites, samples.writesAfterIdempotentProjection());
  effective = samples.effective;
  assert.equal(bridge.projectUiScale(samples.projectUiScale), samples.expectedProjectUiScale);
  assert.deepEqual(zoomWrites, samples.writesAfterIdempotentProjection());
  effective = samples.unscaledExternalZoom;
  assert.equal(bridge.projectUiScale(samples.projectUiScale), samples.expectedProjectUiScale);
  assert.deepEqual(zoomWrites, samples.writesAfterExternalZoomReset());
  assert.equal(bridge.projectUiScale(samples.alternateSupportedScale), samples.expectedAlternateSupportedScale);
  assert.equal(bridge.projectUiScale(samples.unsupportedScale), null);
  assert.deepEqual(zoomWrites, samples.writesAfterAlternateProjection());

  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const values = { ...DEFAULT_INTERFACE, uiScale: UI_SCALE.choices.at(samples.at) };
  const saved = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, typography: values }
  });
  assert.equal(saved.logs.at(samples.at).message.id, samples.expectedId);
  assertNaturalLog(saved.logs.at(samples.at).message);
  assert.deepEqual(application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: initial.appearanceRevision, values: DEFAULT_INTERFACE }), saved);
  const failed = application.confirmInterface({
    presentation: DEFAULT_PRESENTATION,
    sidebar: sidebarObserved,
    revision: saved.appearanceRevision,
    values: { ...values, uiScale: samples.uiScale }
  });
  assert.equal(failed.logs.at(samples.at).message.id, samples.expectedIdLogInterfaceFailed);
  assert.deepEqual(application.confirmInterface({
    presentation: DEFAULT_PRESENTATION,
    sidebar: sidebarObserved,
    revision: saved.appearanceRevision,
    values: { ...values, uiScale: samples.uiScale }
  }), failed);
  const applied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values });
  assert.equal(applied.logs.at(samples.at).message.id, samples.expectedIdLogInterfaceApplied);
  assertNaturalLog(applied.logs.at(samples.at).message);
  assert.deepEqual(application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values }), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(applied.appearance))), applied.appearance);
  assert.equal(isInterfaceValues({ ...values, uiScale: samples.aboveMaximumScale }), false);
  for (const uiScale of samples.uiScaleCases()) {
    assert.equal(isInterfaceValues({ ...values, uiScale }), true);
  }
  for (const uiScale of samples.legacyBelowMinimumScales()) {
    const typography = { ...values, uiScale, fontSize: BASE_FONT_SIZE.maximum, density: UI_DENSITIES[0] };
    assert.equal(isInterfaceValues(typography), false);
    assert.deepEqual(restoreAppearance({ ...DEFAULT_APPEARANCE, typography }).typography, { ...typography, uiScale: samples.migratedMinimumScale });
  }
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    typography: { ...values, uiScale: samples.unsupportedLegacyScale }
  }), null);
  assert.equal(isInterfaceValues({ ...values, uiScale: samples.invalidStoredScale }), false);
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    typography: { ...values, uiScale: samples.invalidStoredScale }
  }).typography.uiScale, samples.expectedUiScale);
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    typography: { ...values, uiScale: samples.aboveMaximumScale }
  }).typography.uiScale, samples.maximumSupportedScale);
  const legacy = { ...DEFAULT_APPEARANCE };
  delete legacy.typography;
  assert.deepEqual(restoreAppearance(legacy), DEFAULT_APPEARANCE);
});

test(messages.logText("test.settings.interface-font"), () => {
  const samples = testData.settingsInterfaceFont;
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const values = { ...DEFAULT_INTERFACE, fontFamily: samples.fontFamily };
  const saved = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, typography: values }
  });
  assertNaturalLog(saved.logs.at(samples.at).message);
  const failed = application.confirmInterface({
    presentation: DEFAULT_PRESENTATION,
    sidebar: sidebarObserved,
    revision: saved.appearanceRevision,
    values: { ...values, fontFamily: samples.fontFamilyNull }
  });
  assert.equal(failed.logs.at(samples.at).message.id, samples.expectedId);
  const applied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values });
  assert.equal(applied.logs.at(samples.at).message.id, samples.expectedIdLogInterfaceApplied);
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
  assert.deepEqual(reset.logs.slice(samples.slice).map(({ message }) => {
    assert.ok(message.id === "log.interface.saved");
    return message.params.setting.id;
  }), samples.expectedMap());
  const resetApplied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: reset.appearanceRevision, values: resetFonts });
  assert.deepEqual(resetApplied.logs.slice(samples.slice).map(({ message }) => {
    assert.ok(message.id === "log.interface.applied");
    return message.params.setting.id;
  }), samples.expectedMap());
  for (const entry of resetApplied.logs.slice(samples.slice)) {
    assert.equal(entry.message.id, samples.expectedIdLogInterfaceApplied);
    assertNaturalLog(entry.message);
  }
  assert.equal(isInterfaceValues({ ...values, fontFamily: samples.invalidControlCharacterFontFamily }), false);
});

test(messages.logText("test.settings.interface-font-size"), () => {
  const samples = testData.settingsInterfaceFontSize;
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const values = { ...DEFAULT_INTERFACE, fontSize: BASE_FONT_SIZE.maximum };
  const saved = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, typography: values }
  });
  assertNaturalLog(saved.logs.at(samples.at).message);
  const applied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values });
  assert.equal(applied.logs.at(samples.at).message.id, samples.expectedId);
  assert.equal(applied.appearance.typography.uiScale, initial.appearance.typography.uiScale);
  const resetSize = { ...values, fontSize: BASE_FONT_SIZE.initial };
  const reset = application.setAppearance({
    expectedRevision: applied.appearanceRevision,
    value: { ...applied.appearance, typography: resetSize }
  });
  assert.deepEqual(reset.appearance.typography, resetSize);
  assert.equal(reset.logs.at(samples.at).message.id, samples.expectedIdLogInterfaceSaved);
  assertNaturalLog(reset.logs.at(samples.at).message);
  const resetApplied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: reset.appearanceRevision, values: resetSize });
  assert.equal(resetApplied.logs.at(samples.at).message.id, samples.expectedId);
  assertNaturalLog(resetApplied.logs.at(samples.at).message);
  assert.equal(isInterfaceValues({ ...values, fontSize: BASE_FONT_SIZE.maximum + BASE_FONT_SIZE.step }), false);
});

test(messages.logText("test.settings.interface-numeric-font"), () => {
  const samples = testData.settingsInterfaceNumericFont;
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
    if (initial.appearance.typography.numericFont !== numericFont) assertNaturalLog(applied.logs.at(samples.at).message);
  }
  assert.equal(isInterfaceValues({ ...DEFAULT_INTERFACE, numericFont: NUMERIC_FONT_PREFIX }), false);
});

test(messages.logText("test.settings.interface-density"), () => {
  const samples = testData.settingsInterfaceDensity;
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
    if (initial.appearance.typography.density !== density) assertNaturalLog(applied.logs.at(samples.at).message);
  }
  assert.equal(isInterfaceValues({ ...DEFAULT_INTERFACE, density: samples.density }), false);
});
