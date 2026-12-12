/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import messages from "../../../../messages/src/catalog.cjs";
import { root, injected } from "../../fixtures/settings/runtime.fixture.mjs";
import { errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createLinuxLogin, LOGIN_ENTRY, desktopEntryExec, PRODUCT, DESKTOP_PLATFORMS, applyStartupWindowState } from "../../fixtures/settings/desktop.fixture.mjs";
import { loginAndStartupCases as testData } from "../../fixtures/settings/window/login-and-startup.fixture.mjs";

test(messages.logText("test.settings.linux-login"), () => {
  const samples = testData.settingsLinuxLogin;
  const home = join(root, samples.joinSecond);
  const oldPath = `/opt/Old ${PRODUCT.name}.AppImage`;
  const newPath = `/opt/New ${PRODUCT.name}.AppImage`;
  const directory = join(home, LOGIN_ENTRY.defaultConfigDirectory, LOGIN_ENTRY.autostartDirectory);
  const file = join(directory, LOGIN_ENTRY.file);
  const system = join(home, samples.joinSecondSystem);

  function verifyEntry(executable, hidden) {
    const [group, ...entries] = readFileSync(file, "utf8").trimEnd().split(samples.split());
    assert.equal(group, samples.expectedGroup);
    assert.equal(entries.length, samples.expectedLength);
    assert.deepEqual(new Set(entries), new Set([samples.set, `Name=${PRODUCT.name}`, `Exec="${executable}"`, `Hidden=${hidden}`, `X-Ousia-Managed=${PRODUCT.appId}`]));
  }

  const previous = createLinuxLogin(home, undefined, oldPath, system);
  assert.equal(previous.read(), false);
  assert.equal(previous.write(samples.write), true);
  verifyEntry(oldPath, samples.verifyEntrySecond);
  assert.equal(previous.read(), true);
  const relocated = createLinuxLogin(home, undefined, newPath, system);
  assert.equal(relocated.read(), null);
  assert.equal(relocated.reconcile(samples.reconcile), true);
  verifyEntry(newPath, samples.verifyEntrySecond);
  assert.equal(relocated.write(samples.writeDisabled), false);
  verifyEntry(newPath, samples.verifyEntrySecondEnabled);
  assert.equal(relocated.reconcile(samples.reconcile), false);
  const foreign = samples.foreign;
  writeFileSync(file, foreign);
  assert.throws(() => relocated.write(samples.write), errorId("error.desktop.login.conflict"));
  assert.equal(readFileSync(file, "utf8"), foreign);
  assert.equal(desktopEntryExec(`/tmp/100% ${PRODUCT.name}.AppImage`), `"/tmp/100%% ${PRODUCT.name}.AppImage"`);
});

test(messages.logText("test.settings.startup-state"), async () => {
  const samples = testData.settingsStartupState;

  class WindowFixture extends EventEmitter {
    state = samples.state;
    destroyed = samples.destroyed;
    isDestroyed() {
      return this.destroyed;
    }
    isFullScreen() {
      return this.state === "fullscreen";
    }
    isMaximized() {
      return this.state === "maximized";
    }
    isMinimized() {
      return this.state === "minimized";
    }
    maximize() {
      this.state = samples.stateMaximized;
      this.emit("maximize");
    }
    minimize() {
      this.state = samples.stateMinimized;
      this.emit("minimize");
    }
    restore() {
      this.state = samples.state;
      this.emit("restore");
    }
    setFullScreen(value) {
      setImmediate(() => {
        this.state = value ? samples.setImmediate : samples.setImmediateNormal;
        this.emit(value ? samples.emit : samples.emitLeaveFullScreen);
      });
    }
  }

  const window = new WindowFixture();
  assert.equal(await applyStartupWindowState(window, samples.applyStartupWindowStateSecond), samples.expectedValue);
  assert.equal(await applyStartupWindowState(window, samples.applyStartupWindowStateSecondMinimized), samples.expectedValueMinimized);
  assert.equal(await applyStartupWindowState(window, samples.applyStartupWindowStateSecondNormal), samples.expectedValueNormal);
  const fullscreen = applyStartupWindowState(window, samples.applyStartupWindowStateSecondFullscreen);
  assert.equal(window.isFullScreen(), false);
  assert.equal(await fullscreen, samples.expectedValueFullscreen);
  assert.equal(await applyStartupWindowState(window, samples.applyStartupWindowStateSecondNormal), samples.expectedValueNormal);
  window.destroyed = true;
  assert.equal(await applyStartupWindowState(window, samples.applyStartupWindowStateSecondFullscreen), null);
});

test(messages.logText("test.settings.windows-login"), () => {
  const samples = testData.settingsWindowsLogin;
  const executable = `C:\\Program Files\\${PRODUCT.name}\\${PRODUCT.name}.exe`;
  const quoted = `"${executable}"`;
  const entry = { name: PRODUCT.appId, path: executable, scope: samples.scope, args: samples.args(), enabled: samples.enabled };
  let items = [];
  let writes = 0;
  let packaged = true;
  const app = {
    get isPackaged() {
      return packaged;
    },
    getPath: () => executable,
    getLoginItemSettings(options) {
      assert.equal(options.path, quoted);
      assert.deepEqual(options.args, samples.expectedArgs());
      return { openAtLogin: samples.openAtLogin, executableWillLaunchAtLogin: items.some((item) => item.enabled), launchItems: items };
    },
    setLoginItemSettings(options) {
      assert.equal(options.path, quoted);
      assert.equal(options.name, PRODUCT.appId);
      assert.deepEqual(options.args, samples.expectedArgs());

      writes += 1;
      items = options.openAtLogin ? [
        { ...entry }
      ] : samples.app();
    }
  };
  const { createLoginRegistration } = injected("src/app/lifecycle/login/login.js", {
    electron: { app },
    "node:process": { platform: DESKTOP_PLATFORMS.windows, env: samples.env() },
    "node:fs": {
      existsSync: (path) => path === executable
    }
  });
  const login = createLoginRegistration();

  assert.equal(login.available(), true);
  assert.equal(login.read(), false);
  assert.equal(login.write(samples.write), true);
  assert.equal(login.reconcile(samples.reconcile), true);
  items = [
    { ...entry, name: entry.name.toUpperCase(), path: executable.toUpperCase() }
  ];
  assert.equal(login.read(), true);

  items = [
    { ...entry, enabled: samples.enabledDisabled }
  ];
  assert.equal(login.reconcile(samples.reconcile), false);
  assert.equal(writes, 1);

  for (const unrelated of [
    { ...entry, scope: samples.scopeMachine },
    { ...entry, name: samples.name },
    { ...entry, args: samples.args2() },
    { ...entry, path: `C:\\Other\\${PRODUCT.name}.exe` }
  ]) {
    items = [unrelated];
    assert.equal(login.read(), false);
  }

  items = [
    { ...entry }
  ];
  assert.equal(login.write(samples.writeDisabled), false);
  assert.equal(writes, samples.expectedWrites);

  packaged = false;
  assert.equal(login.available(), false);
  assert.equal(login.read(), null);
  assert.throws(() => login.write(samples.write), errorId("error.desktop.unsupported"));
  assert.equal(writes, samples.expectedWrites);
});
