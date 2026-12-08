/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";
import messages from "../../../../messages/src/catalog.cjs";
import { INITIAL_SETTING_REVISION } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE } from "../../fixtures/settings/persistence.fixture.mjs";
import { translate, errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { createDesktopSettings, WINDOW_GEOMETRY, WINDOW } from "../../fixtures/settings/desktop.fixture.mjs";
import { injected } from "../../fixtures/settings/runtime.fixture.mjs";

test(messages.logText("test.settings.tray"), () => {
  /** @type {TrayFixture[]} */
  const instances = [];

  class TrayFixture extends EventEmitter {
    destroyed = false;
    image = null;
    /** @type {{ click?: () => void; label?: string }[]} */
    menu = [];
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

  const { createTrayController } = injected("src/app/lifecycle/tray.js", {
    electron: {
      Tray: TrayFixture,
      Menu: {
        buildFromTemplate: (items) => items
      }
    }
  });
  const application = createApplication(fixtureVersion);
  const makeImage = () => ({
    resize: () => ({})
  });
  let icon = makeImage();
  let reveals = 0;
  let quits = 0;
  const tray = createTrayController(() => icon, application, () => reveals++, () => quits++);
  assert.equal(tray.setVisible(true), true);
  assert.equal(tray.setVisible(true), true);
  assert.equal(instances.length, 1);
  const first = instances[0];
  first.emit("click");
  first.menu[2].click();
  assert.equal(reveals, 1);
  assert.equal(quits, 1);
  const { appearance, appearanceRevision } = application.snapshot();
  icon = makeImage();
  application.setAppearance({
    expectedRevision: appearanceRevision,
    value: { ...appearance, language: "ja" }
  });
  assert.equal(first.menu[2].label, translate("ja", { id: "ui.quit" }));
  assert.equal(tray.setVisible(false), false);
  assert.equal(first.destroyed, true);
  assert.equal(tray.setVisible(true), true);
  assert.equal(instances.length, 2);
  tray.dispose();
  assert.equal(instances[1].destroyed, true);
});

test(messages.logText("test.settings.normal-bounds"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const preferences = createDesktopSettings(settings);
    const display = {
      id: 1,
      label: "Primary",
      scaleFactor: 1,
      workArea: { x: 0, y: 0, width: 1920, height: 1080 }
    };
    const { createWindowGeometry } = injected("src/app/lifecycle/windows/state/geometry.js", {
      electron: {
        screen: {
          getAllDisplays: () => [display],
          getPrimaryDisplay: () => display,
          getDisplayMatching: () => display,
          getDisplayNearestPoint: () => display
        }
      },
      "./platform": {
        canPositionWindow: () => true
      }
    });
    const update = (key, value) => preferences.update({ key, value, expectedRevision: preferences.snapshot()[key].record.revision });
    await update("rememberPosition", true);
    await update("rememberSize", true);
    const geometry = createWindowGeometry(settings, preferences);
    const normal = { x: 25, y: 40, width: 1300, height: 960 };
    const window = {
      getNormalBounds: () => normal,
      getBounds: () => display.workArea
    };
    geometry.save(window);
    assert.deepEqual(settings.readTyped(WINDOW_GEOMETRY), {
      position: { x: normal.x, y: normal.y },
      size: { width: normal.width, height: normal.height },
      displayId: display.id
    });
    assert.deepEqual(createWindowGeometry(settings, preferences).initialOptions().options, { ...normal, minWidth: WINDOW.minWidth, minHeight: WINDOW.minHeight });
    await update("rememberPosition", false);
    geometry.save(window);
    assert.equal(settings.readTyped(WINDOW_GEOMETRY).position, null);
    assert.equal(settings.readTyped(WINDOW_GEOMETRY).size.width, normal.width);
    await update("rememberSize", false);
    geometry.save(window);
    assert.equal(settings.readTyped(WINDOW_GEOMETRY).size, null);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.default-size"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const preferences = createDesktopSettings(settings);
    const display = {
      id: 1,
      label: "Primary",
      scaleFactor: 1,
      workArea: { x: 0, y: 0, width: 1920, height: 1200 }
    };
    const screen = {
      getAllDisplays: () => [display],
      getPrimaryDisplay: () => display,
      getDisplayMatching: () => display,
      getDisplayNearestPoint: () => display
    };
    const { createWindowGeometry } = injected("src/app/lifecycle/windows/state/geometry.js", {
      electron: { screen },
      "./platform": {
        canPositionWindow: () => true
      }
    });
    const geometry = createWindowGeometry(settings, preferences);
    let bounds = { x: 0, y: 0, ...geometry.initialOptions().options };
    let maximized = true;
    let minimum = [WINDOW.minWidth, WINDOW.minHeight];
    let minimumWrites = 0;
    let boundsWrites = 0;
    let pendingBounds = null;
    let deferBounds = false;
    const events = new EventEmitter();
    const window = Object.assign(events, {
      isDestroyed: () => false,
      isFullScreen: () => false,
      isMinimized: () => false,
      isMaximized: () => maximized,
      unmaximize() {
        maximized = false;
        events.emit("unmaximize");
      },
      getNormalBounds: () => bounds,
      getBounds: () => bounds,
      getMinimumSize: () => minimum,
      setMinimumSize(width, height) {
        minimumWrites += 1;
        minimum = [width, height];
        bounds = { ...bounds, width: Math.max(bounds.width, width), height: Math.max(bounds.height, height) };
      },
      setBounds(next) {
        boundsWrites += 1;
        if (deferBounds) pendingBounds = next;
        else bounds = next;
      }
    });
    preferences.connect("defaultSize", (value) => geometry.resize(window, value));
    const update = (key, value) => preferences.update({ key, value, expectedRevision: preferences.snapshot()[key].record.revision });
    await update("rememberSize", true);
    const requested = { width: 1600, height: 1000 };
    const result = await update("defaultSize", requested);
    assert.equal(result.application.status, "applied");
    assert.equal(result.application.timing, "immediate");
    preferences.recordEffective("defaultSize", { width: WINDOW.width, height: WINDOW.height }, undefined, INITIAL_SETTING_REVISION);
    assert.deepEqual(preferences.snapshot().defaultSize, result);
    assert.equal(maximized, false);
    assert.deepEqual(settings.readTyped(WINDOW_GEOMETRY).size, requested);
    assert.equal(bounds.width, requested.width);
    assert.equal(bounds.height, requested.height);
    assert.equal(minimumWrites, 0);
    assert.equal(boundsWrites, 1);
    geometry.recover(window);
    assert.equal(boundsWrites, 1);
    minimum = [0, 0];
    bounds = { ...bounds, width: WINDOW.minWidth - 1, height: WINDOW.minHeight - 1 };
    geometry.recover(window);
    assert.equal(minimumWrites, 1);
    assert.equal(boundsWrites, 1);
    bounds = { ...bounds, ...requested };
    assert.deepEqual(createWindowGeometry(settings, preferences).initialOptions().options.width, requested.width);

    const manual = { width: 1700, height: 1100 };
    bounds = { ...bounds, ...manual };
    geometry.save(window);
    const restored = createWindowGeometry(settings, preferences).initialOptions().options;
    assert.deepEqual({ width: restored.width, height: restored.height }, manual);
    assert.deepEqual(preferences.get("defaultSize"), requested);
    await update("defaultSize", requested);
    assert.deepEqual(settings.readTyped(WINDOW_GEOMETRY).size, requested);
    assert.equal(bounds.width, requested.width);
    deferBounds = true;
    const pendingSize = { width: 1500, height: 1020 };
    const pending = geometry.resize(window, pendingSize);
    assert.equal(events.listenerCount("resize"), 1);
    assert.equal(events.listenerCount("closed"), 1);
    events.emit("resize");
    assert.equal(events.listenerCount("resize"), 1);
    assert.ok(pendingBounds);
    bounds = pendingBounds;
    events.emit("resize");
    assert.deepEqual(await pending, pendingSize);
    assert.equal(events.listenerCount("resize"), 0);
    assert.equal(events.listenerCount("closed"), 0);
    assert.deepEqual(settings.readTyped(WINDOW_GEOMETRY).size, pendingSize);

    const closing = geometry.resize(window, requested);
    events.emit("closed");
    await assert.rejects(closing, errorId("error.desktop.apply"));
    assert.equal(events.listenerCount("resize"), 0);
    assert.equal(events.listenerCount("closed"), 0);
    deferBounds = false;

    await update("rememberSize", false);
    bounds = { ...bounds, ...manual };
    geometry.save(window);
    assert.equal(settings.readTyped(WINDOW_GEOMETRY).size, null);
    assert.equal(createWindowGeometry(settings, preferences).initialOptions().options.width, requested.width);
  } finally {
    database.close();
  }
});
