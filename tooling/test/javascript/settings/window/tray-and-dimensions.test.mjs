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
import { trayAndDimensionsCases as testData } from "../../fixtures/settings/window/tray-and-dimensions.fixture.mjs";

test(messages.logText("test.settings.tray"), () => {
  const samples = testData.settingsTray;
  /** @type {TrayFixture[]} */
  const instances = [];

  class TrayFixture extends EventEmitter {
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
    resize: () => (samples.resize())
  });
  let icon = makeImage();
  let reveals = 0;
  let quits = 0;
  const tray = createTrayController(() => icon, application, () => reveals++, () => quits++);
  assert.equal(tray.setVisible(samples.setVisible), true);
  assert.equal(tray.setVisible(samples.setVisible), true);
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
    value: { ...appearance, language: samples.language }
  });
  assert.equal(first.menu[2].label, translate(samples.translate, samples.quitMenuMessage()));
  assert.equal(tray.setVisible(samples.setVisibleDisabled), false);
  assert.equal(first.destroyed, true);
  assert.equal(tray.setVisible(samples.setVisible), true);
  assert.equal(instances.length, samples.expectedLength);
  tray.dispose();
  assert.equal(instances[1].destroyed, true);
});

test(messages.logText("test.settings.normal-bounds"), async () => {
  const samples = testData.settingsNormalBounds;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const preferences = createDesktopSettings(settings);
    const display = samples.display();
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
    await update(samples.update, samples.enableGeometryPersistence);
    await update(samples.updateRememberSize, samples.enableGeometryPersistence);
    const geometry = createWindowGeometry(settings, preferences);
    const normal = samples.normal();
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
    await update(samples.update, samples.disableGeometryPersistence);
    geometry.save(window);
    assert.equal(settings.readTyped(WINDOW_GEOMETRY).position, null);
    assert.equal(settings.readTyped(WINDOW_GEOMETRY).size.width, normal.width);
    await update(samples.updateRememberSize, samples.disableGeometryPersistence);
    geometry.save(window);
    assert.equal(settings.readTyped(WINDOW_GEOMETRY).size, null);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.default-size"), async () => {
  const samples = testData.settingsDefaultSize;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const preferences = createDesktopSettings(settings);
    const display = samples.display();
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
    let bounds = { x: samples.x, y: samples.y, ...geometry.initialOptions().options };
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
    preferences.connect(samples.connect, (value) => geometry.resize(window, value));
    const update = (key, value) => preferences.update({ key, value, expectedRevision: preferences.snapshot()[key].record.revision });
    await update(samples.update, samples.enableGeometryPersistence);
    const requested = samples.requested();
    const result = await update(samples.updateDefaultSize, requested);
    assert.equal(result.application.status, samples.expectedStatus);
    assert.equal(result.application.timing, samples.expectedTiming);
    preferences.recordEffective(samples.recordEffective, { width: WINDOW.width, height: WINDOW.height }, undefined, INITIAL_SETTING_REVISION);
    assert.deepEqual(preferences.snapshot().defaultSize, result);
    assert.equal(maximized, false);
    assert.deepEqual(settings.readTyped(WINDOW_GEOMETRY).size, requested);
    assert.equal(bounds.width, requested.width);
    assert.equal(bounds.height, requested.height);
    assert.equal(minimumWrites, 0);
    assert.equal(boundsWrites, 1);
    geometry.recover(window);
    assert.equal(boundsWrites, 1);
    minimum = samples.minimum();
    bounds = { ...bounds, width: WINDOW.minWidth - 1, height: WINDOW.minHeight - 1 };
    geometry.recover(window);
    assert.equal(minimumWrites, 1);
    assert.equal(boundsWrites, 1);
    bounds = { ...bounds, ...requested };
    assert.deepEqual(createWindowGeometry(settings, preferences).initialOptions().options.width, requested.width);

    const manual = samples.manual();
    bounds = { ...bounds, ...manual };
    geometry.save(window);
    const restored = createWindowGeometry(settings, preferences).initialOptions().options;
    assert.deepEqual({ width: restored.width, height: restored.height }, manual);
    assert.deepEqual(preferences.get(samples.get), requested);
    await update(samples.updateDefaultSize, requested);
    assert.deepEqual(settings.readTyped(WINDOW_GEOMETRY).size, requested);
    assert.equal(bounds.width, requested.width);
    deferBounds = true;
    const pendingSize = samples.pendingSize();
    const pending = geometry.resize(window, pendingSize);
    assert.equal(events.listenerCount(samples.listenerCount), 1);
    assert.equal(events.listenerCount(samples.listenerCountClosed), 1);
    events.emit("resize");
    assert.equal(events.listenerCount(samples.listenerCount), 1);
    assert.ok(pendingBounds);
    bounds = pendingBounds;
    events.emit("resize");
    assert.deepEqual(await pending, pendingSize);
    assert.equal(events.listenerCount(samples.listenerCount), 0);
    assert.equal(events.listenerCount(samples.listenerCountClosed), 0);
    assert.deepEqual(settings.readTyped(WINDOW_GEOMETRY).size, pendingSize);

    const closing = geometry.resize(window, requested);
    events.emit("closed");
    await assert.rejects(closing, errorId("error.desktop.apply"));
    assert.equal(events.listenerCount(samples.listenerCount), 0);
    assert.equal(events.listenerCount(samples.listenerCountClosed), 0);
    deferBounds = false;

    await update(samples.update, samples.disableGeometryPersistence);
    bounds = { ...bounds, ...manual };
    geometry.save(window);
    assert.equal(settings.readTyped(WINDOW_GEOMETRY).size, null);
    assert.equal(createWindowGeometry(settings, preferences).initialOptions().options.width, requested.width);
  } finally {
    database.close();
  }
});
