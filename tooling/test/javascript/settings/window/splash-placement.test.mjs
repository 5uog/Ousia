/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import ts from "typescript";
import messages from "../../../../messages/src/catalog.cjs";
import { requirePath } from "../../../../repository/src/filesystem/paths.mjs";
import { compilerOptions } from "../../fixtures/config/compilation.fixture.mjs";
import { root, load, injected } from "../../fixtures/settings/runtime.fixture.mjs";
import { SPLASH_IPC, SPLASH_PRESENTATION } from "../../fixtures/settings/ipc.fixture.mjs";
import { DEFAULT_APPEARANCE, IMAGE_TRANSFER_CHUNK_BYTES } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE } from "../../fixtures/settings/persistence.fixture.mjs";
import { errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createDesktopSettings, WINDOW_GEOMETRY, SPLASH } from "../../fixtures/settings/desktop.fixture.mjs";
import { singleFrameGifFixture, backgroundGifBytes, largeBackgroundGif } from "../../fixtures/settings/theme.fixture.mjs";

test(messages.logText("test.settings.splash-placement"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const primary = {
      id: 1,
      label: "Primary",
      scaleFactor: 1,
      bounds: { x: 0, y: 0, width: 1920, height: 1080 },
      workArea: { x: 0, y: 0, width: 1920, height: 1040 }
    };
    const secondary = {
      id: 2,
      label: "Secondary",
      scaleFactor: 1.5,
      bounds: { x: -1700, y: -100, width: 1700, height: 1200 },
      workArea: { x: -1700, y: -100, width: 1700, height: 1160 }
    };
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
    const { createWindowGeometry } = injected("src/app/lifecycle/windows/state/geometry.js", {
      electron: { screen },
      "./platform": platform
    });
    const handlers = new Map();
    /** @type {() => import("../../../../../src/config/ipc/contract.js").SplashPresentation | Promise<import("../../../../../src/config/ipc/contract.js").SplashPresentation>} */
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
      moves = 0;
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
        ipcMain.emit(SPLASH_IPC.ready, {}, await inspectSplash(), false);
      }
    }

    const delays = [];
    const { showSplash, positionSplash } = injected("src/app/lifecycle/windows/startup/splash.js", {
      electron: { screen, ipcMain, BrowserWindow: SplashWindow },
      "../state/platform": platform,
      "../security": {
        protectWindow: () => undefined
      },
      "../../../ipc/sender": {
        trustedSender: () => true
      },
      "../presentation/system-motion": {
        nativeMotionScale: () => 1
      },
      "../presentation/animation": {
        delay: async (milliseconds) => {
          delays.push(milliseconds);
        },
        fade: async () => undefined
      }
    });
    const settings = createSettings(database);
    const preferences = createDesktopSettings(settings);
    const updateDisplay = (value) => preferences.update({ key: "display", value, expectedRevision: preferences.snapshot().display.record.revision });
    const geometry = createWindowGeometry(settings, preferences);
    const resizedIcon = {
      toDataURL: () => "data:image/png;base64,"
    };
    const icon = {
      resize: () => resizedIcon
    };
    const minimumSeconds = DEFAULT_APPEARANCE.splashMinimumSeconds;
    const centerPrimary = [810, 370];
    const centerSecondary = [-1000, 330];

    await updateDisplay(secondary.id);
    const selected = geometry.initialOptions();
    assert.equal(selected.display.id, secondary.id);
    const splash = await showSplash(icon, minimumSeconds, selected.display.workArea);
    assert.equal(splash.presentation, SPLASH_PRESENTATION.static);
    assert.deepEqual(delays, [minimumSeconds * load(join(root, "src/config/shared/units.js")).MILLISECONDS_PER_SECOND]);
    await splash.minimumElapsed;
    assert.equal(splash.gifRequested, false);
    assert.deepEqual(splash.window.getPosition(), centerSecondary);
    assert.equal(splash.window.options.width, SPLASH.size);
    assert.equal(splash.window.options.height, SPLASH.size);

    positionSplash(splash.window, selected.display.workArea);
    assert.equal(splash.window.moves, 0);
    positionSplash(splash.window, primary.workArea);
    assert.deepEqual(splash.window.getPosition(), centerPrimary);
    assert.equal(splash.window.moves, 1);

    settings.writeTyped(WINDOW_GEOMETRY, { position: null, size: null, displayId: secondary.id });
    await updateDisplay("previous");
    const previous = createWindowGeometry(settings, preferences);
    assert.equal(previous.initialOptions().display.id, secondary.id);
    positionSplash(splash.window, previous.initialOptions().display.workArea);
    assert.deepEqual(splash.window.getPosition(), centerSecondary);

    connected = [primary];
    assert.equal(previous.initialOptions().display.id, primary.id);
    positionSplash(splash.window, previous.initialOptions().display.workArea);
    assert.deepEqual(splash.window.getPosition(), centerPrimary);

    positioning = false;
    const unmanaged = await showSplash(icon, minimumSeconds, primary.workArea);
    assert.equal(Object.hasOwn(unmanaged.window.options, "x"), false);
    assert.equal(Object.hasOwn(unmanaged.window.options, "y"), false);
    positionSplash(unmanaged.window, secondary.workArea);
    assert.equal(unmanaged.window.moves, 0);
    assert.equal(handlers.size, 0);

    const { inspectGif } = load(join(root, "src/config/settings/image/gif.js"));
    const { INITIAL_CROP } = load(join(root, "src/config/settings/image/icon-crop.js"));
    const readModule = "src/ui/client/images/binary-read.ts";
    const readPath = join(root, readModule.replace(/\.ts$/u, ".js"));
    mkdirSync(dirname(readPath), { recursive: true });
    writeFileSync(readPath, ts.transpileModule(readFileSync(requirePath(readModule), "utf8"), { compilerOptions }).outputText);
    const { readBinaryChunks } = load(readPath);
    const singleChunk = backgroundGifBytes();
    assert.ok(singleChunk.byteLength <= IMAGE_TRANSFER_CHUNK_BYTES);
    assert.equal(await readBinaryChunks(singleChunk.byteLength, async (offset) => {
      assert.equal(offset, 0);
      return singleChunk;
    }), singleChunk);
    let reading = true;
    assert.equal(await readBinaryChunks(singleChunk.byteLength, async () => {
      reading = false;
      return singleChunk;
    }, () => reading), null);

    for (const data of [backgroundGifBytes(), largeBackgroundGif()]) {
      const metadata = inspectGif(new Uint8Array(data));
      assert.ok(metadata && metadata.frameCount > 1);
      const animation = { data, metadata, name: "fixture.gif", frame: 0, crop: INITIAL_CROP, playSidebar: false };

      inspectSplash = async () => {
        const logo = handlers.get(SPLASH_IPC.logo)({});
        assert.deepEqual(logo.animation, { byteLength: data.byteLength, metadata, crop: INITIAL_CROP });
        const read = async (offset) => handlers.get(SPLASH_IPC.read)({}, offset);
        for (const offset of [-1, 1, data.byteLength, Math.ceil(data.byteLength / IMAGE_TRANSFER_CHUNK_BYTES) * IMAGE_TRANSFER_CHUNK_BYTES]) await assert.rejects(read(offset), errorId("error.invalid.request"));

        const buffer = await readBinaryChunks(logo.animation.byteLength, read);
        assert.deepEqual(buffer, data);
        await assert.rejects(readBinaryChunks(data.byteLength, async () => new ArrayBuffer(0)), errorId("error.invalid.request"));
        assert.equal(await readBinaryChunks(data.byteLength, async () => null), null);
        assert.equal(await readBinaryChunks(data.byteLength, read, () => false), null);
        return SPLASH_PRESENTATION.animated;
      };

      const animated = await showSplash(icon, minimumSeconds, primary.workArea, animation);
      assert.equal(animated.presentation, SPLASH_PRESENTATION.animated);
      assert.equal(animated.gifRequested, true);
      assert.equal(handlers.size, 0);
    }

    const data = backgroundGifBytes(singleFrameGifFixture);
    const metadata = inspectGif(new Uint8Array(data));
    assert.equal(metadata.frameCount, 1);
    inspectSplash = () => {
      assert.equal(handlers.get(SPLASH_IPC.logo)({}).animation, null);
      return SPLASH_PRESENTATION.static;
    };
    const still = await showSplash(icon, minimumSeconds, primary.workArea, { data, metadata, name: "fixture.gif", frame: 0, crop: INITIAL_CROP, playSidebar: false });
    assert.equal(still.presentation, SPLASH_PRESENTATION.static);
    assert.equal(still.gifRequested, false);
    assert.equal(handlers.size, 0);
  } finally {
    database.close();
  }
});
