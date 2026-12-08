/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { AUTOMATION } from "../../render-measure/config/automation.mjs";
import { createPlan, automationOptions } from "../../render-measure/src/automation/plan.mjs";
import { runRequiredScenarios } from "../../render-measure/src/automation/run.mjs";
import { measurementWindowBounds } from "../../render-measure/src/automation/window-geometry.mjs";
import { scenarioActivity } from "../../render-measure/src/automation/activity.mjs";

const displays = [
  { id: 1, primary: true },
  { id: 2, primary: false },
  { id: 3, primary: false }
];

test("automatic Windows plan covers native edges, separate API resize, settings and displays", () => {
  const plan = createPlan("win32", displays);
  assert.equal(plan.length, 101);
  assert.ok(plan.every(({ supported }) => supported));
  assert.equal(new Set(plan.map(({ condition, mode }) => `${condition}:${mode}`)).size, plan.length);
  for (const edge of AUTOMATION.edgeNames) for (const mode of ["low", "detailed"]) assert.ok(plan.some((entry) => entry.name === "native-resize" && entry.edge === edge && entry.mode === mode && entry.settings.background === "png"));
  for (const background of AUTOMATION.backgroundVariants) for (const name of ["idle", "scroll", "programmatic-resize", "native-resize"]) assert.ok(plan.some((entry) => entry.name === name && entry.settings.background === background));
  for (const display of displays.slice(1)) assert.ok(plan.some((entry) => entry.settings.display === display.id));
  assert.ok(plan.some(({ settings }) => settings.theme === "custom"));
  assert.ok(plan.some(({ settings }) => settings.grid));
  assert.ok(plan.some(({ settings }) => settings.highContrast));
  assert.ok(plan.some(({ name, popup }) => name === "native-resize" && popup));
  assert.ok(plan.some(({ name }) => name === "search"));
  assert.ok(plan.every(({ name }) => name !== "manual-resize"));
});

test("repetitions preserve condition identity; unsupported native operations remain explicit", () => {
  const plan = createPlan("linux", displays, 2);
  const first = plan.filter(({ repetition }) => repetition === 1), second = plan.filter(({ repetition }) => repetition === 2);
  assert.deepEqual(first.map(({ condition }) => condition), second.map(({ condition }) => condition));
  assert.equal(new Set(plan.map(({ index }) => index)).size, plan.length);
  assert.ok(plan.filter(({ name }) => name === "native-resize").every(({ supported }) => !supported));
  assert.deepEqual(automationOptions(["--repetitions=2", "--without-presentmon"]), {
    repetitions: 2,
    nativeArgs: ["--without-presentmon"]
  });
  assert.equal(automationOptions(["--repetitions=0"]), null);
  assert.equal(automationOptions(["--repetitions=2", "--repetitions=3"]), null);
});

function observations(events, drag = null) {
  return { measurementStartNs: "100", measurementEndNs: "200", main: events, nativeDrag: drag };
}

test("unperformed resize is invalid, and outside-interval operations cannot validate it", () => {
  const outside = [900, 920, 900].map((width, index) => ({
    type: "resize",
    timeNs: String(index + 1),
    boundsDip: { width, height: 700 }
  }));
  assert.equal(scenarioActivity("native-resize", observations(outside, { state: "completed", edge: "right" }), "right").state, "insufficient-activity");
});

test("native resize requires both directions, matching will-resize edge, and completed input", () => {
  const events = [900, 920, 900].flatMap((width, index) => [
    {
      type: "will-resize",
      timeNs: String(110 + index),
      details: { edge: "right" }
    },
    {
      type: "resize",
      timeNs: String(120 + index),
      boundsDip: { width, height: 700 }
    }
  ]);
  assert.equal(scenarioActivity("native-resize", observations(events, { state: "completed", edge: "right" }), "right").state, "observed");
  assert.equal(scenarioActivity("native-resize", observations(events, { state: "completed", edge: "left" }), "left").state, "insufficient-activity");
  assert.equal(scenarioActivity("native-resize", observations(events, { state: "failed", edge: "right" }), "right").state, "insufficient-activity");
  assert.equal(scenarioActivity("programmatic-resize", observations(events)).state, "insufficient-activity");
});

test("scroll requires actual bidirectional movement and a renderer scroll event", () => {
  const data = {
    ...observations([]),
    actions: [0, 40, 0].map((top, index) => ({
      timeNs: String(120 + index),
      result: { top }
    })),
    renderer: {
      samples: [
        { type: "scroll" }
      ]
    }
  };
  assert.equal(scenarioActivity("scroll", data).state, "observed");
  assert.equal(scenarioActivity("scroll", {
    ...data,
    renderer: {
      samples: []
    }
  }).state, "insufficient-activity");
});

for (const state of ["preparation-failed", "failed", "invalid-trace", "invalid-activity", "invalid-native-coverage"]) test(`required scenario sequence stops at ${state}`, async () => {
  const plan = createPlan("win32", displays).slice(0, 3);
  const attempted = [], reports = [];
  await assert.rejects(runRequiredScenarios(plan, "fixture", new AbortController().signal, (text) => reports.push(text), async (entry) => {
    attempted.push(entry.index);
    return { state: entry.index === plan[0].index ? "captured-unverified" : state };
  }));
  assert.deepEqual(attempted, plan.slice(0, 2).map(({ index }) => index));
  assert.equal(reports.length, 3);
});

test("native resize positions preserve minimum dimensions and expose each requested edge on an undersized high-DPI display", () => {
  const area = { x: -800, y: -100, width: 800, height: 600 };
  const minimum = [1120, 960];
  for (const edge of AUTOMATION.edgeNames) {
    const bounds = measurementWindowBounds(area, minimum, 2, edge);
    assert.equal(bounds.width, minimum[0]);
    assert.equal(bounds.height, minimum[1]);
    if (edge.includes("left")) assert.equal(bounds.x, -746);
    if (edge.includes("right")) assert.equal(bounds.x + bounds.width, -54);
    if (edge.includes("top")) assert.equal(bounds.y, -46);
    if (edge.includes("bottom")) assert.equal(bounds.y + bounds.height, 446);
  }
  assert.deepEqual(measurementWindowBounds(area, minimum, 2), { x: -960, y: -280, width: 1120, height: 960 });
});

test("native resize preserves centered geometry when the requested edge has sufficient space", () => {
  const area = { x: 0, y: 0, width: 1920, height: 1080 };
  const minimum = [1120, 700];
  const centered = measurementWindowBounds(area, minimum, 1);
  for (const edge of AUTOMATION.edgeNames) assert.deepEqual(measurementWindowBounds(area, minimum, 1, edge), centered);
});
