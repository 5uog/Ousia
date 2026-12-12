/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/** @param {{packaged: boolean, executable: string, userData: string, source: string, clsid: string, scriptPath: string, script: string, programs: string}} options */
export function createWindowsShellDependencies({ packaged, executable, userData, source, clsid, scriptPath, script, programs }) {
  const paths = { exe: executable, userData };
  const commands = [], writes = [], appDetails = [], activatorUpdates = [];
  const links = new Map(), files = new Map();
  const native = {
    app: {
      isPackaged: packaged,
      getPath: (name) => paths[name],
      getAppPath: () => source,
      toastActivatorCLSID: clsid,
      setToastActivatorCLSID: (value) => activatorUpdates.push(value)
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
  const substitutions = {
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
  };
  const window = {
    setAppDetails: (value) => appDetails.push(value)
  };

  return { substitutions, window, links, files, writes, appDetails, commands, activatorUpdates };
}

/** @param {Buffer} png @param {Record<string, unknown>[]} resizeRequests */
export function mockIconImage(png, resizeRequests) {
  return {
    resize(options) {
      resizeRequests.push(options);
      return {
        toPNG: () => png
      };
    }
  };
}
