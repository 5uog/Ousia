/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { EventEmitter } from "node:events";

/** @param {typeof import("../fixtures/settings/window/tray-and-dimensions.fixture.mjs").trayAndDimensionsCases.settingsTray} samples */
export function createTrayMock(samples) {
  /** @type {MockTray[]} */
  const instances = [];

  class MockTray extends EventEmitter {
    destroyed = samples.destroyed;
    image = samples.image;
    /** @type {{ click?: () => void; label?: string }[]} */
    menu = samples.menu();
    constructor(image) {
      super();
      this.image = image;
      instances.push(this);
    }
    setToolTip() {}
    setContextMenu(menu) {
      this.menu = menu;
    }
    setImage(image) {
      this.image = image;
    }
    isDestroyed() {
      return this.destroyed;
    }
    destroy() {
      this.destroyed = true;
    }
  }

  return { Tray: MockTray, instances };
}
