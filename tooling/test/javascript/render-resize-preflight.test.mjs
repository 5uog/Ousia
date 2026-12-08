/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import messages from "../../messages/src/catalog.cjs";
import { focusNativeWindow, NativeDragCleanupError } from "../../render-measure/src/automation/native-drag.mjs";
import { runResizePreflights, verifyNativeResize } from "../../render-measure/src/automation/preflight.mjs";
import { CAPTURE } from "../../render-measure/config/contract.mjs";
import { AUTOMATION } from "../../render-measure/config/automation.mjs";
import { NATIVE_DRAG } from "../../render-measure/config/native-drag.mjs";

function fakeWindow() {
  let width = 900;
  const bounds = () => ({ x: 0, y: 0, width, height: 700 });
  const window = Object.assign(new EventEmitter(), {
    getBounds: bounds,
    getContentBounds: bounds,
    getMinimumSize: () => [600, 500],
    webContents: {
      getZoomFactor: () => 1
    },
    isMaximized: () => false,
    isFullScreen: () => false,
    isVisible: () => true,
    resize(next) {
      window.emit("will-resize", {}, { ...bounds(), width: next }, { edge: "right" });
      width = next;
      window.emit("resize");
    }
  });
  return window;
}

const screen = {
  getDisplayMatching: () => ({ id: 1, scaleFactor: 1 })
};

for (const valid of [true, false]) test(`preflight ${valid ? "accepts" : "rejects"} an actual observed resize history`, async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-preflight-"));
  const window = fakeWindow();
  let stopped = false;
  const prepare = async (_window, _directory, edge, _signal, _executable, duration) => {
    assert.equal(duration, NATIVE_DRAG.preflightDurationMs);
    return {
      async run() {
        if (valid) for (const width of [910, 920, 900]) window.resize(width);
        return { state: "completed", edge };
      },
      async stop() {
        stopped = true;
        return {
          outcome: { code: 0 }
        };
      }
    };
  };
  try {
    const run = verifyNativeResize(/** @type {any} */ (window), /** @type {any} */ (screen), directory, "fixture", "right", new AbortController().signal, /** @type {any} */ (prepare));
    if (valid) assert.equal((await run).state, "observed");
    else await assert.rejects(run);
    const status = JSON.parse(readFileSync(join(directory, CAPTURE.status), "utf8"));
    assert.equal(status.state, valid ? "observed" : "failed");
    assert.equal(stopped, true);
    assert.equal(window.listenerCount("resize"), 0);
    assert.equal(window.listenerCount("will-resize"), 0);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("preflight reports the actual preparation failure before any resize event", async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-preflight-"));
  const window = fakeWindow();
  const failure = new Error(messages.errorText("tooling.render_measure.unavailable", "fixture-prepare"));
  try {
    await assert.rejects(verifyNativeResize(/** @type {any} */ (window), /** @type {any} */ (screen), directory, "fixture", "left", new AbortController().signal, async () => {
      throw failure;
    }), (error) => error instanceof Error && error.cause === failure && error.message.includes(failure.message));
    const status = JSON.parse(readFileSync(join(directory, CAPTURE.status), "utf8"));
    assert.equal(status.stage, "prepare");
    assert.equal(status.outcome, null);
    assert.equal(status.diagnostic.message, failure.message);
    assert.equal(status.cleanupUnconfirmed, false);
    assert.equal(status.activity.nativeRequests, 0);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("native window preparation requests focus only if necessary and respects cancellation", async () => {
  let focused = false, calls = 0, raised = 0;
  const window = {
    isDestroyed: () => false,
    isFocused: () => focused,
    moveTop: () => {
      raised += 1;
    },
    focus: () => {
    calls += 1;
    focused = true;
  }
  };
  const abort = new AbortController();
  await focusNativeWindow(window, abort.signal);
  await focusNativeWindow(window, abort.signal);
  assert.equal(calls, 1);
  assert.equal(raised, 2);
  abort.abort();
  await assert.rejects(focusNativeWindow(window, abort.signal));
  assert.equal(calls, 1);
});

test("preflight distinguishes an unconfirmed helper cleanup from an ordinary failure", async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-preflight-"));
  const window = fakeWindow();
  const failure = new NativeDragCleanupError(messages.errorText("tooling.render_measure.unavailable", "fixture-cleanup"));
  try {
    await assert.rejects(verifyNativeResize(/** @type {any} */ (window), /** @type {any} */ (screen), directory, "fixture", "left", new AbortController().signal, async () => {
      throw failure;
    }), NativeDragCleanupError);
    const status = JSON.parse(readFileSync(join(directory, CAPTURE.status), "utf8"));
    assert.equal(status.cleanupUnconfirmed, true);
    assert.equal(status.diagnostic.message, failure.message);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("a failed edge does not discard the other native preflight measurements", async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-preflight-"));
  const attempted = [], reports = [];
  try {
    const result = await runResizePreflights(directory, new AbortController().signal, async (edge) => {
      attempted.push(edge);
      if (edge === "left") throw new Error(messages.errorText("tooling.render_measure.unavailable", "fixture-prepare"));
      return { state: "observed" };
    }, (text) => reports.push(text));
    assert.deepEqual(attempted, AUTOMATION.edgeNames);
    assert.equal(result.state, "incomplete");
    assert.equal(result.edges[0].state, "failed");
    assert.equal(result.edges.slice(1).every(({ state }) => state === "observed"), true);
    assert.equal(reports.length, 1);
    assert.deepEqual(JSON.parse(readFileSync(join(directory, CAPTURE.status), "utf8")), result);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("unconfirmed native helper cleanup prevents subsequent input operations", async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-preflight-"));
  const attempted = [];
  try {
    await assert.rejects(runResizePreflights(directory, new AbortController().signal, async (edge) => {
      attempted.push(edge);
      throw new NativeDragCleanupError(messages.errorText("tooling.render_measure.unavailable", "fixture-cleanup"));
    }, () => {}), NativeDragCleanupError);
    assert.deepEqual(attempted, ["left"]);
    assert.equal(JSON.parse(readFileSync(join(directory, CAPTURE.status), "utf8")).state, "failed");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
