/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/** @param {typeof import("../fixtures/settings/window/login-and-startup.fixture.mjs").loginAndStartupCases.settingsWindowsLogin} samples */
export function createWindowsLoginMock(samples, executable, entry) {
  let items = samples.app();
  let packaged = samples.initiallyPackaged;
  const reads = [];
  const writes = [];
  const app = {
    get isPackaged() {
      return packaged;
    },
    getPath: () => executable,
    getLoginItemSettings(options) {
      reads.push(options);
      return { openAtLogin: samples.openAtLogin, executableWillLaunchAtLogin: items.some((item) => item.enabled), launchItems: items };
    },
    setLoginItemSettings(options) {
      writes.push(options);
      items = options.openAtLogin ? [
        { ...entry }
      ] : samples.app();
    }
  };

  function setItems(value) {
    items = value;
  }

  function setPackaged(value) {
    packaged = value;
  }

  return { app, reads, writes, setItems, setPackaged };
}
