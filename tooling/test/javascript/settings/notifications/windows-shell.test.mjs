/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { requirePath } from "../../../../repository/src/filesystem/paths.mjs";
import { win32 } from "node:path";
import messages from "../../../../messages/src/catalog.cjs";
import { injected } from "../../fixtures/settings/runtime.fixture.mjs";
import { windowsShellCases as testData } from "../../fixtures/settings/notifications/windows-shell.fixture.mjs";

/** @param {boolean} packaged */
function fixture(packaged) {
  const programs = testData.setup.programs;
  const executable = packaged ? testData.setup.executable : testData.setup.executable2;
  const source = testData.setup.source;
  const userData = testData.setup.userData;
  const applicationId = testData.setup.applicationId;
  const clsid = testData.setup.clsid;
  const paths = { exe: executable, userData };
  const scriptPath = win32.join(source, testData.setup.programsScript);
  const script = readFileSync(requirePath(testData.setup.programsScript), "utf8").trimEnd();
  const commands = [];
  const links = new Map();
  const files = new Map();
  const writes = [];
  const appDetails = [];
  const native = {
    app: {
      isPackaged: packaged,
      getPath: (name) => paths[name],
      getAppPath: () => source,
      toastActivatorCLSID: clsid,
      setToastActivatorCLSID: (value) => assert.equal(value, clsid)
    },
    shell: {
      readShortcutLink: (path) => ({ ...links.get(path) }),
      writeShortcutLink: (path, operation, value) => {
        writes.push({ path, operation });
        links.set(path, { ...links.get(path), ...value });

        return true;
      }
    }
  };
  const { createWindowsShellIdentity } = injected("src/app/icons/windows-shell.js", {
    electron: native,
    "node:fs": {
      existsSync: (path) => links.has(path) || files.has(path),
      mkdirSync: () => {},
      readFileSync: (path) => path === scriptPath ? script : files.get(path),
      writeFileSync: (path, data) => files.set(path, data)
    },
    "../../runtime/entry": {
      runSystemTool: (tool, args) => {
        commands.push({ tool, args });
        return programs;
      }
    }
  });
  const window = {
    setAppDetails: (value) => appDetails.push(value)
  };
  const identity = createWindowsShellIdentity(testData.setup.createWindowsShellIdentity);
  const path = win32.join(programs, packaged ? testData.setup.joinSecond : testData.setup.joinSecondElectronLnk);

  return { identity, window, path, programs, source, executable, applicationId, clsid, links, files, writes, appDetails, commands, script };
}

/** @param {Buffer} png */
function image(png) {
  return {
    resize(options) {
      assert.equal(options.width, testData.setup.expectedWidth);
      assert.equal(options.height, testData.setup.expectedHeight);

      return {
        toPNG: () => png
      };
    }
  };
}

test(messages.logText("test.settings.windows-shell-icon"), () => {
  const samples = testData.settingsWindowsShellIcon;
  for (const packaged of samples.packagedCases()) {
    const { identity, window, path, programs, source, executable, applicationId, clsid, links, files, writes, appDetails, commands, script } = fixture(packaged);
    const initial = Buffer.from(samples.from());
    const custom = Buffer.concat([initial, Buffer.from(samples.from2())]);
    const foreignPath = win32.join(programs, packaged ? samples.joinSecond : samples.joinSecondOusiaLnk);
    const foreign = samples.foreign();
    links.set(foreignPath, foreign);
    identity.synchronize(window, image(initial));
    assert.equal(commands.length, 1);
    assert.equal(Buffer.from(commands[0].args.at(testData.setup.encodedCommandIndex), "base64").toString(testData.setup.scriptEncoding), script);
    assert.equal(writes.length, 0);
    assert.equal(links.has(path), false);
    assert.equal(appDetails[0].appId, applicationId);
    const original = appDetails[0].appIconPath;
    const ico = files.get(original);
    assert.equal(ico.readUInt16LE(samples.readUInt16LE), 1);
    assert.equal(ico.readUInt16LE(samples.readUInt16LEValue4), 1);
    assert.equal(ico.readUInt32LE(samples.readUInt32LE), initial.length);
    assert.deepEqual(ico.subarray(ico.readUInt32LE(samples.readUInt32LEValue18)), initial);

    identity.prepare(image(initial));
    assert.deepEqual(writes.at(samples.at), { path, operation: samples.operation });
    assert.equal(links.get(path).icon, original);
    assert.equal(links.get(path).args, packaged ? samples.expectedArgs : `"${source}"`);
    assert.equal(links.get(path).appUserModelId, applicationId);
    assert.equal(links.get(path).toastActivatorClsid, clsid);

    links.set(path, { target: executable, args: samples.args, appUserModelId: applicationId, toastActivatorClsid: clsid, icon: executable, iconIndex: samples.iconIndex });
    identity.synchronize(window, image(initial));
    assert.equal(links.get(path).icon, original);
    assert.equal(links.get(path).toastActivatorClsid, clsid);
    assert.equal(links.get(path).args, packaged ? samples.expectedArgs : `"${source}"`);
    assert.deepEqual(links.get(foreignPath), foreign);

    identity.prepare(image(initial));
    assert.equal(links.get(path).cwd, win32.dirname(executable));
    assert.equal(links.get(path).appUserModelId, applicationId);
    const count = writes.length;
    identity.prepare(image(initial));
    assert.equal(writes.length, count);

    identity.synchronize(window, image(custom));
    const selected = links.get(path).icon;
    assert.notEqual(selected, original);
    assert.equal(appDetails.at(samples.at).appIconPath, selected);
    assert.deepEqual(files.get(selected).subarray(samples.subarray), custom);
    identity.synchronize(window, image(initial));
    assert.equal(links.get(path).icon, original);

    links.set(path, foreign);
    assert.throws(() => identity.prepare(image(initial)));
    assert.deepEqual(links.get(path), foreign);
  }
});
