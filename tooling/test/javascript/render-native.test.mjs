/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { linuxTraceConfig, wprArguments } from "../../render-measure/src/native/raw-commands.mjs";

test("WPR manipulates only the named recording instance", () => {
  const instance = "ousia-test";
  assert.deepEqual(wprArguments("start", instance), ["-start", "gpu", "-filemode", "-instancename", instance]);
  assert.deepEqual(wprArguments("stop", instance, "a b.etl"), ["-stop", "a b.etl", "-instancename", instance]);
  assert.deepEqual(wprArguments("cancel", instance), ["-cancel", "-instancename", instance]);
  assert.throws(() => wprArguments("stop", instance));
});

test("Perfetto configuration uses advertised GPU and DRM events only", () => {
  const result = linuxTraceConfig("sched:sched_switch\ndrm:drm_vblank_event\ndma_fence:dma_fence_signaled\ndrm:drm_vblank_event\n");
  assert.deepEqual(result.events, ["dma_fence/dma_fence_signaled", "drm/drm_vblank_event"]);
  assert.ok(result.config.includes('ftrace_events: "drm/drm_vblank_event"'));
  assert.ok(!result.config.includes("sched_switch"));
  assert.equal(linuxTraceConfig("sched:sched_switch"), null);
});
