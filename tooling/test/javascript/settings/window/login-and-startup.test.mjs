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

test(messages.logText("test.settings.linux-login"), () => {
  const home = join(root, "login-home");
  const oldPath = `/opt/Old ${PRODUCT.name}.AppImage`;
  const newPath = `/opt/New ${PRODUCT.name}.AppImage`;
  const directory = join(home, LOGIN_ENTRY.defaultConfigDirectory, LOGIN_ENTRY.autostartDirectory);
  const file = join(directory, LOGIN_ENTRY.file);
  const system = join(home, "system");

  function verifyEntry(executable, hidden) {
    const [group, ...entries] = readFileSync(file, "utf8").trimEnd().split(/\r?\n/u);
    assert.equal(group, "[Desktop Entry]");
    assert.equal(entries.length, 5);
    assert.deepEqual(new Set(entries), new Set(["Type=Application", `Name=${PRODUCT.name}`, `Exec="${executable}"`, `Hidden=${hidden}`, `X-Ousia-Managed=${PRODUCT.appId}`]));
  }

  const previous = createLinuxLogin(home, undefined, oldPath, system);
  assert.equal(previous.read(), false);
  assert.equal(previous.write(true), true);
  verifyEntry(oldPath, false);
  assert.equal(previous.read(), true);
  const relocated = createLinuxLogin(home, undefined, newPath, system);
  assert.equal(relocated.read(), null);
  assert.equal(relocated.reconcile(true), true);
  verifyEntry(newPath, false);
  assert.equal(relocated.write(false), false);
  verifyEntry(newPath, true);
  assert.equal(relocated.reconcile(true), false);
  const foreign = "[Desktop Entry]\nType=Application\n";
  writeFileSync(file, foreign);
  assert.throws(() => relocated.write(true), errorId("error.desktop.login.conflict"));
  assert.equal(readFileSync(file, "utf8"), foreign);
  assert.equal(desktopEntryExec(`/tmp/100% ${PRODUCT.name}.AppImage`), `"/tmp/100%% ${PRODUCT.name}.AppImage"`);
});

test(messages.logText("test.settings.startup-state"), async () => {
  class WindowFixture extends EventEmitter {
    state = "normal";
    destroyed = false;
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
      this.state = "maximized";
      this.emit("maximize");
    }
    minimize() {
      this.state = "minimized";
      this.emit("minimize");
    }
    restore() {
      this.state = "normal";
      this.emit("restore");
    }
    setFullScreen(value) {
      setImmediate(() => {
        this.state = value ? "fullscreen" : "normal";
        this.emit(value ? "enter-full-screen" : "leave-full-screen");
      });
    }
  }

  const window = new WindowFixture();
  assert.equal(await applyStartupWindowState(window, "maximized"), "maximized");
  assert.equal(await applyStartupWindowState(window, "minimized"), "minimized");
  assert.equal(await applyStartupWindowState(window, "normal"), "normal");
  const fullscreen = applyStartupWindowState(window, "fullscreen");
  assert.equal(window.isFullScreen(), false);
  assert.equal(await fullscreen, "fullscreen");
  assert.equal(await applyStartupWindowState(window, "normal"), "normal");
  window.destroyed = true;
  assert.equal(await applyStartupWindowState(window, "fullscreen"), null);
});

test(messages.logText("test.settings.windows-login"), () => {
  const executable = `C:\\Program Files\\${PRODUCT.name}\\${PRODUCT.name}.exe`;
  const quoted = `"${executable}"`;
  const entry = {
    name: PRODUCT.appId,
    path: executable,
    scope: "user",
    args: [],
    enabled: true
  };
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
      assert.deepEqual(options.args, []);
      return { openAtLogin: false, executableWillLaunchAtLogin: items.some((item) => item.enabled), launchItems: items };
    },
    setLoginItemSettings(options) {
      assert.equal(options.path, quoted);
      assert.equal(options.name, PRODUCT.appId);
      assert.deepEqual(options.args, []);

      writes += 1;
      items = options.openAtLogin ? [
        { ...entry }
      ] : [];
    }
  };
  const { createLoginRegistration } = injected("src/app/lifecycle/login/login.js", {
    electron: { app },
    "node:process": {
      platform: DESKTOP_PLATFORMS.windows,
      env: {}
    },
    "node:fs": {
      existsSync: (path) => path === executable
    }
  });
  const login = createLoginRegistration();

  assert.equal(login.available(), true);
  assert.equal(login.read(), false);
  assert.equal(login.write(true), true);
  assert.equal(login.reconcile(true), true);
  items = [
    { ...entry, name: entry.name.toUpperCase(), path: executable.toUpperCase() }
  ];
  assert.equal(login.read(), true);

  items = [
    { ...entry, enabled: false }
  ];
  assert.equal(login.reconcile(true), false);
  assert.equal(writes, 1);

  for (const unrelated of [
    { ...entry, scope: "machine" },
    { ...entry, name: "other-entry" },
    {
      ...entry,
      args: ["--other-mode"]
    },
    { ...entry, path: `C:\\Other\\${PRODUCT.name}.exe` }
  ]) {
    items = [unrelated];
    assert.equal(login.read(), false);
  }

  items = [
    { ...entry }
  ];
  assert.equal(login.write(false), false);
  assert.equal(writes, 2);

  packaged = false;
  assert.equal(login.available(), false);
  assert.equal(login.read(), null);
  assert.throws(() => login.write(true), errorId("error.desktop.unsupported"));
  assert.equal(writes, 2);
});
