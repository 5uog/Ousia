/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, delimiter } from "node:path";
import { test } from "node:test";
import { PRESENTMON } from "../../render-measure/config/presentmon.mjs";
import { inspectPresentMon, presentMonCandidates, presentMonOptions, readPresentMonSettings, savePresentMonSettings } from "../../render-measure/src/native/presentmon.mjs";

function consoleHelp(command, args) {
  return { command, args, status: 1, signal: null, stdout: "", stderr: `PresentMon 2.4.1\n${Object.values(PRESENTMON.flags).join(" ")}`, error: null };
}

test("PresentMon accepts absolute configuration paths and rejects ambiguous options", () => {
  const path = join(tmpdir(), "PresentMon.exe");
  assert.deepEqual(presentMonOptions([]), { path: null, disabled: false });
  assert.deepEqual(presentMonOptions([PRESENTMON.option, path]), { path, disabled: false });
  assert.deepEqual(presentMonOptions([`${PRESENTMON.option}=${path}`]), { path, disabled: false });
  assert.deepEqual(presentMonOptions([PRESENTMON.skipOption]), { path: null, disabled: true });
  assert.throws(() => presentMonOptions([PRESENTMON.option, "relative.exe"]));
  assert.throws(() => presentMonOptions([PRESENTMON.skipOption, PRESENTMON.option, path]));
});

test("PresentMon validates console capabilities and persists only a valid selection", () => {
  const root = mkdtempSync(join(tmpdir(), "ousia-presentmon-test-"));
  try {
    const executable = join(root, "PresentMon.exe");
    const replacement = join(root, "PresentMon-2.4.1-x64.exe");
    const bytes = "fixture executable";
    writeFileSync(executable, bytes);
    writeFileSync(replacement, bytes);
    assert.equal(readPresentMonSettings(root), null);
    const selected = inspectPresentMon(executable, consoleHelp);
    assert.equal(selected.state, "available");
    assert.equal(selected.version, "2.4.1");
    assert.equal(selected.sha256, createHash("sha256").update(bytes).digest("hex"));
    savePresentMonSettings(root, selected);
    assert.equal(readPresentMonSettings(root), selected.path);
    const rejected = inspectPresentMon(replacement, (command, args) => ({ ...consoleHelp(command, args), stderr: "PresentMon 2.4.1" }));
    assert.equal(rejected.state, "incompatible");
    assert.throws(() => savePresentMonSettings(root, rejected));
    assert.equal(readPresentMonSettings(root), selected.path);
    const updated = inspectPresentMon(replacement, consoleHelp);
    savePresentMonSettings(root, updated);
    assert.equal(readPresentMonSettings(root), updated.path);
    assert.equal(inspectPresentMon(join(root, "absent.exe"), consoleHelp).state, "unavailable");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("PresentMon discovery recognizes managed and PATH console executables", () => {
  const root = mkdtempSync(join(tmpdir(), "ousia-presentmon-discovery-"));
  try {
    const managed = join(root, ...PRESENTMON.managedDirectory);
    const bin = join(root, "bin");
    mkdirSync(managed, { recursive: true });
    mkdirSync(bin);
    const first = join(managed, "PresentMon-2.4.1-x64.exe");
    const second = join(bin, "PresentMon.exe");
    for (const path of [first, second, join(bin, "PresentMonUI.exe")]) writeFileSync(path, "fixture");
    assert.deepEqual(presentMonCandidates(root, { PATH: [bin, "relative"].join(delimiter) }), [first, second]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
