/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { EventEmitter } from "node:events";

/** @param {typeof import("../fixtures/settings/window/login-and-startup.fixture.mjs").loginAndStartupCases.settingsStartupState} samples */
export function createStartupWindowMock(samples) {
  class StartupWindowMock extends EventEmitter {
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

  return new StartupWindowMock();
}
