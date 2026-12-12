/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { EventEmitter } from "node:events";
import { SPLASH_IPC, SPLASH_PRESENTATION } from "../fixtures/settings/ipc.fixture.mjs";

/** @param {typeof import("../fixtures/settings/window/splash-placement.fixture.mjs").splashPlacementCases.settingsSplashPlacement} samples */
export function createSplashWindowMock(samples) {
  const primary = samples.primary();
  const secondary = samples.secondary();
  let connected = [primary, secondary];
  let positioning = true;
  const screen = {
    getPrimaryDisplay: () => primary,
    getAllDisplays: () => connected,
    getDisplayMatching: (area) => connected.includes(secondary) && area.x < 0 ? secondary : primary
  };
  const platform = {
    canPositionWindow: () => positioning
  };
  const handlers = new Map();
  /** @type {() => import("../../../../src/config/ipc/schemas/contract.js").SplashPresentation | Promise<import("../../../../src/config/ipc/schemas/contract.js").SplashPresentation>} */
  let inspectSplash = () => SPLASH_PRESENTATION.static;
  const ipcMain = Object.assign(new EventEmitter(), {
    handle(channel, handler) {
      handlers.set(channel, handler);
    },
    removeHandler(channel) {
      handlers.delete(channel);
    }
  });

  class SplashWindow extends EventEmitter {
    webContents = Object.assign(new EventEmitter(), {
      send: () => undefined,
      isDestroyed: () => false
    });
    moves = samples.moves;
    constructor(options) {
      super();
      this.options = options;
      this.position = [options.x, options.y];
    }
    isDestroyed() {
      return false;
    }
    getBounds() {
      return { x: this.position[0], y: this.position[1], width: this.options.width, height: this.options.height };
    }
    setSize(width, height) {
      this.options = { ...this.options, width, height };
    }
    getPosition() {
      return this.position;
    }
    setPosition(x, y) {
      this.position = [x, y];
      this.moves += 1;
    }
    setOpacity() {}
    showInactive() {}
    show() {}
    async loadFile() {
      this.emit("ready-to-show");
      ipcMain.emit(SPLASH_IPC.ready, samples.readyEvent(), await inspectSplash(), samples.backgroundFailed);
    }
  }

  return {
    primary,
    secondary,
    screen,
    platform,
    ipcMain,
    SplashWindow,
    handlers,
    setConnected(displays) {
      connected = displays;
    },
    setPositioning(value) {
      positioning = value;
    },
    /** @param {typeof inspectSplash} inspect */
    setInspection(inspect) {
      inspectSplash = inspect;
    }
  };
}
