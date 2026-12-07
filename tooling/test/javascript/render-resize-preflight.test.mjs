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
import { verifyNativeResize } from "../../render-measure/src/automation/preflight.mjs";
import { CAPTURE } from "../../render-measure/config/contract.mjs";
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
