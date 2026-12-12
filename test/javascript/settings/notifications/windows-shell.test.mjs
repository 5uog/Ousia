/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { win32 } from "node:path";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { mockIconImage } from "../../mocks/windows-shell.mock.mjs";
import { windowsShellCases as testData, createWindowsShellFixture } from "../../fixtures/settings/notifications/windows-shell.fixture.mjs";

test(messages.logText("test.settings.windows-shell-icon"), () => {
  const samples = testData.settingsWindowsShellIcon;
  for (const packaged of samples.packagedCases()) {
    const { identity, window, path, programs, source, executable, applicationId, clsid, links, files, writes, appDetails, commands, script, activatorUpdates } = createWindowsShellFixture(packaged);
    const resizeRequests = [];
    const initial = Buffer.from(samples.initialPngBytes());
    const custom = Buffer.concat([initial, Buffer.from(samples.customPngSuffix())]);
    const foreignPath = win32.join(programs, packaged ? samples.foreignPackagedShortcut : samples.foreignDevelopmentShortcut);
    const foreign = samples.foreign();
    links.set(foreignPath, foreign);
    identity.synchronize(window, mockIconImage(initial, resizeRequests));
    assert.equal(commands.length, testData.setup.commandCountAfterDiscovery);
    assert.equal(Buffer.from(commands[0].args.at(testData.setup.encodedCommandIndex), "base64").toString(testData.setup.scriptEncoding), script);
    assert.equal(writes.length, testData.setup.noShortcutWrites);
    assert.equal(links.has(path), false);
    assert.equal(appDetails[0].appId, applicationId);
    const original = appDetails[0].appIconPath;
    const ico = files.get(original);
    assert.equal(ico.readUInt16LE(samples.iconTypeOffset), testData.setup.expectedIconType);
    assert.equal(ico.readUInt16LE(samples.iconCountOffset), testData.setup.expectedIconCount);
    assert.equal(ico.readUInt32LE(samples.imageLengthOffset), initial.length);
    assert.deepEqual(ico.subarray(ico.readUInt32LE(samples.imageOffsetField)), initial);

    identity.prepare(mockIconImage(initial, resizeRequests));
    assert.deepEqual(writes.at(samples.latestWriteIndex), { path, operation: samples.createOperation });
    assert.equal(links.get(path).icon, original);
    assert.equal(links.get(path).args, packaged ? samples.packagedArguments : `"${source}"`);
    assert.equal(links.get(path).appUserModelId, applicationId);
    assert.equal(links.get(path).toastActivatorClsid, clsid);

    links.set(path, { target: executable, args: samples.missingArguments, appUserModelId: applicationId, toastActivatorClsid: clsid, icon: executable, iconIndex: samples.iconIndex });
    identity.synchronize(window, mockIconImage(initial, resizeRequests));
    assert.equal(links.get(path).icon, original);
    assert.equal(links.get(path).toastActivatorClsid, clsid);
    assert.equal(links.get(path).args, packaged ? samples.packagedArguments : `"${source}"`);
    assert.deepEqual(links.get(foreignPath), foreign);

    identity.prepare(mockIconImage(initial, resizeRequests));
    assert.equal(links.get(path).cwd, win32.dirname(executable));
    assert.equal(links.get(path).appUserModelId, applicationId);
    const count = writes.length;
    identity.prepare(mockIconImage(initial, resizeRequests));
    assert.equal(writes.length, count);

    identity.synchronize(window, mockIconImage(custom, resizeRequests));
    const selected = links.get(path).icon;
    assert.notEqual(selected, original);
    assert.equal(appDetails.at(samples.latestWriteIndex).appIconPath, selected);
    assert.deepEqual(files.get(selected).subarray(samples.icoHeaderLength), custom);
    identity.synchronize(window, mockIconImage(initial, resizeRequests));
    assert.equal(links.get(path).icon, original);

    links.set(path, foreign);
    assert.throws(() => identity.prepare(mockIconImage(initial, resizeRequests)));
    assert.deepEqual(links.get(path), foreign);

    assert.ok(resizeRequests.length > 0);
    for (const options of resizeRequests) {
      assert.equal(options.width, testData.setup.expectedWidth);
      assert.equal(options.height, testData.setup.expectedHeight);
    }
    for (const value of activatorUpdates) assert.equal(value, clsid);
  }
});
