/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createPlan } from "../../render-measure/src/automation/plan.mjs";
import { validateBrokerRequest } from "../../render-measure/src/native/broker/worker.mjs";
import { safeChildDirectory, writeAtomic, readMessage } from "../../render-measure/src/native/broker/protocol.mjs";
import { elevatedProcessCommand } from "../../render-measure/src/platform/powershell.mjs";

test("broker accepts only planned scenario operations and identified browser PID", () => {
  const plan = createPlan("win32");
  const request = {
    sequence: 1,
    operation: "start",
    scenario: "1-idle",
    pids: [100, 101]
  };
  assert.equal(validateBrokerRequest(request, 1, plan, 100), plan[0]);
  assert.equal(validateBrokerRequest({ ...request, scenario: "../1-idle" }, 1, plan, 100), null);
  assert.equal(validateBrokerRequest({
    ...request,
    pids: [101]
  }, 1, plan, 100), null);
  assert.equal(validateBrokerRequest({ ...request, executable: "example.exe" }, 1, plan, 100), null);
  assert.equal(validateBrokerRequest(request, 2, plan, 100), null);
  assert.equal(validateBrokerRequest({ sequence: 2, operation: "stop", scenario: "1-idle" }, 2, plan, 100), plan[0]);
});

test("broker result directory rejects traversal and linked child directories", () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-broker-test-"));
  try {
    const target = join(directory, "target");
    mkdirSync(target);
    assert.equal(safeChildDirectory(directory, "target"), target);
    assert.throws(() => safeChildDirectory(directory, "../target"));
    if (process.platform !== "win32") {
      symlinkSync(target, join(directory, "link"), "dir");
      assert.throws(() => safeChildDirectory(directory, "link"));
    }
    writeAtomic(target, "data.json", { sequence: 1 });
    assert.deepEqual(readMessage(target, "data.json"), { sequence: 1 });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("PowerShell arguments preserve spaces and literal apostrophes", () => {
  const value = elevatedProcessCommand("C:\\Program Files\\node.exe", '"C:\\Ousia\'s directory\\file.txt"');
  assert.equal(value, `$ErrorActionPreference = 'Stop'; $process = Start-Process -FilePath 'C:\\Program Files\\node.exe' -ArgumentList '"C:\\Ousia''s directory\\file.txt"' -Verb RunAs -WindowStyle Hidden -PassThru; $process.Id`);
});
