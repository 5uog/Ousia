/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { win32 } from "node:path";
import messages from "../../../../messages/src/catalog.cjs";
import { injected } from "../../fixtures/settings/runtime.fixture.mjs";

/** @param {boolean} packaged */
function fixture(packaged) {
  const programs = "C:\\Redirected Programs";
  const executable = packaged ? "C:\\Ousia\\Ousia.exe" : "C:\\Source\\node_modules\\electron\\dist\\electron.exe";
  const source = "C:\\Source";
  const userData = "C:\\User\\Ousia";
  const applicationId = "io.ousia.desktop";
  const clsid = "{A8A95A25-B6B3-46CF-A948-8F8E7B8EFB55}";
  const paths = { exe: executable, userData };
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
      readFileSync: (path) => files.get(path),
      writeFileSync: (path, data) => files.set(path, data)
    },
    "../../runtime/entry": {
      runSystemTool: () => programs
    }
  });
  const window = {
    setAppDetails: (value) => appDetails.push(value)
  };
  const identity = createWindowsShellIdentity("C:\\Windows");
  const path = win32.join(programs, packaged ? "Ousia.lnk" : "Electron.lnk");

  return { identity, window, path, programs, source, executable, applicationId, clsid, links, files, writes, appDetails };
}

/** @param {Buffer} png */
function image(png) {
  return {
    resize(options) {
      assert.equal(options.width, 256);
      assert.equal(options.height, 256);

      return {
        toPNG: () => png
      };
    }
  };
}

test(messages.logText("test.settings.windows-shell-icon"), () => {
  for (const packaged of [false, true]) {
    const { identity, window, path, programs, source, executable, applicationId, clsid, links, files, writes, appDetails } = fixture(packaged);
    const initial = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const custom = Buffer.concat([initial, Buffer.from([1, 2, 3])]);
    const foreignPath = win32.join(programs, packaged ? "Electron.lnk" : "Ousia.lnk");
    const foreign = { target: "C:\\Other\\Other.exe", appUserModelId: "other.desktop", icon: "foreign.ico", iconIndex: 0 };
    links.set(foreignPath, foreign);
    identity.synchronize(window, image(initial));
    assert.equal(writes.length, 0);
    assert.equal(links.has(path), false);
    assert.equal(appDetails[0].appId, applicationId);
    const original = appDetails[0].appIconPath;
    const ico = files.get(original);
    assert.equal(ico.readUInt16LE(2), 1);
    assert.equal(ico.readUInt16LE(4), 1);
    assert.equal(ico.readUInt32LE(14), initial.length);
    assert.deepEqual(ico.subarray(ico.readUInt32LE(18)), initial);

    identity.prepare(image(initial));
    assert.deepEqual(writes.at(-1), { path, operation: "create" });
    assert.equal(links.get(path).icon, original);
    assert.equal(links.get(path).args, packaged ? "" : `"${source}"`);
    assert.equal(links.get(path).appUserModelId, applicationId);
    assert.equal(links.get(path).toastActivatorClsid, clsid);

    links.set(path, { target: executable, args: "", appUserModelId: applicationId, toastActivatorClsid: clsid, icon: executable, iconIndex: 0 });
    identity.synchronize(window, image(initial));
    assert.equal(links.get(path).icon, original);
    assert.equal(links.get(path).toastActivatorClsid, clsid);
    assert.equal(links.get(path).args, packaged ? "" : `"${source}"`);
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
    assert.equal(appDetails.at(-1).appIconPath, selected);
    assert.deepEqual(files.get(selected).subarray(22), custom);
    identity.synchronize(window, image(initial));
    assert.equal(links.get(path).icon, original);

    links.set(path, foreign);
    assert.throws(() => identity.prepare(image(initial)));
    assert.deepEqual(links.get(path), foreign);
  }
});
