/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../../messages/src/catalog.cjs";
import { WINDOW_GEOMETRY, fitWindowGeometry, resolveDisplay, WINDOW } from "../../fixtures/settings/desktop.fixture.mjs";

test(messages.logText("test.settings.geometry"), () => {
  const primary = {
    id: 1,
    label: "Primary",
    scaleFactor: 1,
    workArea: { x: 0, y: 0, width: 1920, height: 1080 }
  };
  const secondary = {
    id: 2,
    label: "Secondary",
    scaleFactor: 2,
    workArea: { x: -1600, y: -200, width: 1600, height: 1000 }
  };
  const size = { width: WINDOW.width, height: WINDOW.height };
  const displays = [primary, secondary];
  assert.equal(resolveDisplay("previous", secondary.id, primary, displays), secondary);
  assert.equal(resolveDisplay("primary", secondary.id, primary, displays), primary);
  assert.equal(resolveDisplay(secondary.id, null, primary, [primary]), primary);
  assert.deepEqual(fitWindowGeometry(secondary.workArea, size, { x: -2000, y: 200 }), { x: -1600, y: -160, ...size, minWidth: WINDOW.minWidth, minHeight: WINDOW.minHeight });
  const small = { x: 0, y: 0, width: 800, height: 600 };
  assert.deepEqual(fitWindowGeometry(small, size, null), { ...small, minWidth: small.width, minHeight: small.height });
  assert.deepEqual(WINDOW_GEOMETRY.restore({
    position: { x: -20, y: 30 }
  }), {
    ok: true,
    value: {
      position: { x: -20, y: 30 },
      size: null,
      displayId: null
    }
  });
});
