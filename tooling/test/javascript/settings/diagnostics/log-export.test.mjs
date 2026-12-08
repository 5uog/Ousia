/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import messages from "../../../../messages/src/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";
import { DEFAULT_APPEARANCE } from "../../fixtures/settings/appearance.fixture.mjs";
import { assertFixedLog } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";

test(messages.logText("test.settings.log-export"), async () => {
  const { exportLogs } = load(join(root, "src/app/ipc/services/dialogs/log-export.js"));
  const directory = mkdtempSync(join(tmpdir(), "ousia-log-export-"));
  try {
    const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE);
    application.log({ id: "log.started" });

    const before = application.snapshot().logs;
    const filePath = join(directory, "logs.json");
    const save = (result) => ({
      showSaveDialog: async () => result
    });

    assert.equal(await exportLogs({}, application, save({ canceled: false, filePath }), () => true), true);
    assert.deepEqual(JSON.parse(readFileSync(filePath, "utf8")), before);
    assertFixedLog(application.snapshot().logs.at(-1).message, "log.logs.exported");

    assert.equal(await exportLogs({}, application, save({ canceled: true }), () => true), false);
    assertFixedLog(application.snapshot().logs.at(-1).message, "log.logs.export_cancelled");

    const settled = application.snapshot().logs;
    assert.equal(await exportLogs({}, application, save({ canceled: true }), () => false), false);
    assert.deepEqual(application.snapshot().logs, settled);

    await assert.rejects(() => exportLogs({}, application, save({ canceled: false, filePath: directory }), () => true));
    assert.deepEqual(application.snapshot().logs, settled);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
