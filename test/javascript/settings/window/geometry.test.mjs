/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { WINDOW_GEOMETRY, fitWindowGeometry, resolveDisplay, WINDOW } from "../../fixtures/settings/desktop.fixture.mjs";
import { geometryCases as testData } from "../../fixtures/settings/window/geometry.fixture.mjs";

test(messages.logText("test.settings.geometry"), () => {
  const samples = testData.settingsGeometry;
  const primary = samples.primary();
  const secondary = samples.secondary();
  const size = { width: WINDOW.width, height: WINDOW.height };
  const displays = [primary, secondary];
  assert.equal(resolveDisplay(samples.previousDisplaySelection, secondary.id, primary, displays), secondary);
  assert.equal(resolveDisplay(samples.primaryDisplaySelection, secondary.id, primary, displays), primary);
  assert.equal(resolveDisplay(secondary.id, samples.missingPreviousDisplay, primary, [primary]), primary);
  assert.deepEqual(fitWindowGeometry(secondary.workArea, size, samples.offscreenPosition()), { x: samples.x, y: samples.y, ...size, minWidth: WINDOW.minWidth, minHeight: WINDOW.minHeight });
  const small = samples.small();
  assert.deepEqual(fitWindowGeometry(small, size, samples.unrememberedPosition), { ...small, minWidth: small.width, minHeight: small.height });
  assert.deepEqual(WINDOW_GEOMETRY.restore(samples.savedPositionOnly()), samples.restoredPositionOnly());
});
