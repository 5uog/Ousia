/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";
import { DEFAULT_APPEARANCE } from "../../fixtures/settings/appearance.fixture.mjs";
import { assertFixedLog } from "../../helpers/diagnostic-assertions.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { logExportCases as testData } from "../../fixtures/settings/diagnostics/log-export.fixture.mjs";

test(messages.logText("test.settings.log-export"), async () => {
  const samples = testData.settingsLogExport;
  const { exportLogs } = load(join(root, "src/app/ipc/services/dialogs/log-export.js"));
  const directory = mkdtempSync(join(tmpdir(), samples.temporaryExportScope));
  try {
    const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE);
    application.log(samples.log());

    const before = application.snapshot().logs;
    const filePath = join(directory, samples.exportedLogFilename);
    const save = (result) => ({
      showSaveDialog: async () => result
    });

    assert.equal(await exportLogs(samples.exportLogs(), application, save({ canceled: samples.canceled, filePath }), () => true), true);
    assert.deepEqual(JSON.parse(readFileSync(filePath, "utf8")), before);
    assertFixedLog(application.snapshot().logs.at(samples.at).message, "log.logs.exported");

    assert.equal(await exportLogs(samples.exportLogs(), application, save(samples.save()), () => true), false);
    assertFixedLog(application.snapshot().logs.at(samples.at).message, "log.logs.export_cancelled");

    const settled = application.snapshot().logs;
    assert.equal(await exportLogs(samples.exportLogs(), application, save(samples.save()), () => false), false);
    assert.deepEqual(application.snapshot().logs, settled);

    await assert.rejects(() => exportLogs(samples.exportLogs(), application, save({ canceled: samples.canceled, filePath: directory }), () => true));
    assert.deepEqual(application.snapshot().logs, settled);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
