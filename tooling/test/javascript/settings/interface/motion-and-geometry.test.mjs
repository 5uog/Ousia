/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { createRequire } from "node:module";
import { compileFunction } from "node:vm";
import ts from "typescript";
import messages from "../../../../messages/src/catalog.cjs";
import { requirePath } from "../../../../repository/src/filesystem/paths.mjs";
import { compilerOptions } from "../../fixtures/config/compilation.fixture.mjs";
import { root, load, injected } from "../../fixtures/settings/runtime.fixture.mjs";
import { DEFAULT_APPEARANCE, restoreAppearance, APPEARANCE_STORAGE } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings } from "../../fixtures/settings/persistence.fixture.mjs";
import { ApplicationFailure, assertNaturalLog, errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { DEFAULT_PRESENTATION, isPresentationValues, sidebarObserved, DEFAULT_INTERFACE } from "../../fixtures/settings/interface.fixture.mjs";
import { expectedCategories } from "../../fixtures/settings/navigation.fixture.mjs";

test(messages.logText("test.settings.presentation"), () => {
  const baseAppearance = { ...DEFAULT_APPEARANCE };
  delete baseAppearance.presentation;
  const { pauseInactive, syncReducedMotion, ...legacyPresentation } = DEFAULT_PRESENTATION;

  assert.equal(pauseInactive, false);
  assert.equal(syncReducedMotion, true);
  assert.deepEqual(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    presentation: { ...legacyPresentation, pauseInactive: true }
  })?.presentation, { ...DEFAULT_PRESENTATION, pauseInactive: true });
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    presentation: { ...legacyPresentation, syncReducedMotion: "yes" }
  }), null);
  assert.deepEqual(restoreAppearance({ ...DEFAULT_APPEARANCE, presentation: legacyPresentation }), DEFAULT_APPEARANCE);
  assert.equal(isPresentationValues(legacyPresentation), false);
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    presentation: { ...legacyPresentation, pauseInactive: "yes" }
  }), null);

  assert.equal(DEFAULT_PRESENTATION.scrollbars, "always");
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    presentation: { ...DEFAULT_PRESENTATION, scrollbars: "auto" }
  })?.presentation.scrollbars, "auto");
  assert.deepEqual(restoreAppearance(baseAppearance), DEFAULT_APPEARANCE);
  assert.equal(isPresentationValues({ ...DEFAULT_PRESENTATION, statusBar: "yes" }), false);

  for (const legacyVisibility of [true, false]) {
    assert.deepEqual(restoreAppearance({
      ...DEFAULT_APPEARANCE,
      presentation: { ...DEFAULT_PRESENTATION, statusBar: legacyVisibility }
    })?.presentation, DEFAULT_PRESENTATION);
  }

  const presentation = { ...DEFAULT_PRESENTATION, pauseInactive: true, syncReducedMotion: false };
  const path = join(root, "presentation.sqlite");
  let database = openDatabase(path);

  try {
    const settings = createSettings(database);
    settings.write(APPEARANCE_STORAGE.key, { ...DEFAULT_APPEARANCE, presentation: legacyPresentation });
    assert.deepEqual(settings.readTyped(APPEARANCE_STORAGE), DEFAULT_APPEARANCE);
    settings.writeTyped(APPEARANCE_STORAGE, { ...DEFAULT_APPEARANCE, presentation });
    database.close();
    database = openDatabase(path);
    assert.deepEqual(createSettings(database).readTyped(APPEARANCE_STORAGE).presentation, presentation);
  } finally {
    database.close();
  }

  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const saved = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, presentation }
  });

  assert.equal(saved.logs.at(-1).message.id, "log.interface.saved");
  for (const id of ["ui.interface.pauseInactive", "ui.interface.syncReducedMotion"]) {
    const log = saved.logs.find((entry) => entry.message.id === "log.interface.saved" && entry.message.params?.setting?.id === id);
    assert.ok(log);
    assertNaturalLog(log.message);
  }

  const observed = { revision: saved.appearanceRevision, values: DEFAULT_INTERFACE, sidebar: sidebarObserved, presentation };
  assert.deepEqual(application.confirmInterface({ ...observed, revision: initial.appearanceRevision }), saved);
  const applied = application.confirmInterface(observed);
  assert.equal(applied.logs.at(-1).message.id, "log.interface.applied");
  assertNaturalLog(applied.logs.at(-1).message);
  for (const id of ["ui.interface.pauseInactive", "ui.interface.syncReducedMotion"]) {
    const log = applied.logs.find((entry) => entry.message.id === "log.interface.applied" && entry.message.params?.setting?.id === id);
    assert.ok(log);
    assertNaturalLog(log.message);
  }
  assert.deepEqual(application.confirmInterface(observed), applied);
});

test(messages.logText("test.settings.geometry-observation"), () => {
  const filename = join(root, "src/ui/client/layout/measurement-coordinator.js");
  const moduleExports = {};
  const listeners = new Map();
  const notifications = [];
  const events = [];
  const element = {
    getBoundingClientRect() {
      events.push("rect");
      return { width: 100, height: 40 };
    }
  };
  const mockWindow = {
    innerWidth: 800,
    innerHeight: 600,
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: (name) => listeners.delete(name)
  };

  class Observer {
    constructor(callback) {
      notifications.push(callback);
    }
    observe() {}
    unobserve() {}
    disconnect() {
      events.push("disconnect");
    }
  }

  compileFunction(readFileSync(filename, "utf8"), ["exports", "window", "ResizeObserver", "getComputedStyle"])(moduleExports, mockWindow, Observer, () => {
    events.push("style");
    return { width: "100px" };
  });

  const { geometry } = /** @type {ReturnType<typeof load>} */ (moduleExports);
  const first = geometry.register((stage) => {
    events.push("read-first");
    assert.equal(stage.rect(element).width, 100);
    assert.equal(stage.style(element).width, "100px");
    return () => {
      events.push("write-first");
      return (next) => {
        events.push("read-after-write");
        assert.equal(next.rect(element).height, 40);
      };
    };
  }, { resize: true });
  const second = geometry.register((stage) => {
    events.push("read-second");
    assert.equal(stage.rect(element).height, 40);
    assert.equal(stage.style(element).width, "100px");
    return () => {
      events.push("write-second");
    };
  }, { resize: true });

  listeners.get("resize")();
  assert.deepEqual(events, ["read-first", "rect", "style", "read-second", "write-first", "write-second", "read-after-write", "rect"]);

  first.disconnect();
  second.disconnect();
  assert.equal(listeners.size, 0);

  events.length = 0;
  const border = geometry.register((stage) => {
    assert.equal(stage.borderBox(element)?.blockSize, 40);
  });

  border.observe(element, "border-box");
  assert.equal(notifications.length, 1);
  notifications[0]([
    {
      target: element,
      borderBoxSize: [
        { inlineSize: 100, blockSize: 40 }
      ]
    }
  ]);
  assert.deepEqual(events, []);

  border.disconnect();
  assert.deepEqual(events, ["disconnect"]);
  assert.equal(listeners.size, 0);

  const { observeShell } = injected("src/ui/client/layout/shell-observer.js", {
    "./measurement-coordinator": { geometry }
  });

  let footerHeight = 38;
  const footer = {
    getBoundingClientRect: () => ({ height: footerHeight })
  };

  const { SHELL_GEOMETRY_PROJECTION } = load(join(root, "src/config/ui/layout/shell.js"));
  const elements = new Map([
    [SHELL_GEOMETRY_PROJECTION.footer, footer]
  ]);
  const projected = new Map();
  const documentRoot = {
    querySelector: (selector) => elements.get(selector) ?? null,
    style: {
      getPropertyValue: (property) => projected.get(property) ?? "",
      setProperty: (property, value) => projected.set(property, value),
      removeProperty: (property) => projected.delete(property)
    }
  };

  const disconnectShell = observeShell(documentRoot);
  assert.equal(projected.get(SHELL_GEOMETRY_PROJECTION.footerHeight), "38px");

  footerHeight = 54.5;
  notifications.at(-1)([
    {
      target: footer,
      borderBoxSize: [
        { inlineSize: 100, blockSize: footerHeight }
      ]
    }
  ]);
  assert.equal(projected.get(SHELL_GEOMETRY_PROJECTION.footerHeight), "54.5px");

  disconnectShell();
  assert.equal(projected.size, 0);
  assert.equal(listeners.size, 0);

  elements.delete(SHELL_GEOMETRY_PROJECTION.footer);
  assert.equal(observeShell(documentRoot), undefined);
  assert.equal(projected.size, 0);
});

test(messages.logText("test.settings.workspace-scroll"), () => {
  const { WORKSPACE_SCROLL_PROJECTION } = load(join(root, "src/config/ui/layout/shell.js"));
  const observed = new Set();
  const properties = new Map();
  const sourceProperties = new Map();
  const source = Object.assign(new EventTarget(), {
    children: [
      {}
    ],
    scrollLeft: 0,
    scrollTop: 0,
    scrollWidth: 600,
    scrollHeight: 900,
    clientWidth: 300,
    clientHeight: 400,
    offsetWidth: 311,
    style: {
      getPropertyValue: (property) => sourceProperties.get(property) ?? "",
      setProperty: (property, value) => sourceProperties.set(property, value),
      removeProperty: (property) => sourceProperties.delete(property)
    }
  });

  const scrollbars = Object.assign(new EventTarget(), {
    scrollLeft: 0,
    scrollTop: 0,
    style: {
      getPropertyValue: (property) => properties.get(property) ?? "",
      setProperty: (property, value) => properties.set(property, value),
      removeProperty: (property) => properties.delete(property)
    }
  });

  const style = {
    borderLeftWidth: "1px",
    borderRightWidth: "1px",
    overflowX: "auto",
    overflowY: "auto",
    getPropertyValue: (property) => property === WORKSPACE_SCROLL_PROJECTION.scrollbarSize ? "9px" : ""
  };
  /** @type {{ mutate?: (records: { target: EventTarget; type: string }[]) => void }} */
  const callbacks = {};
  let disconnected = false;
  let mutationDisconnected = false;

  const geometry = {
    register(read) {
      const run = () => {
        let next = read;
        while (next) next = next({
          style: () => style
        })?.();
      };

      return {
        observe: (element) => observed.add(element),
        unobserve: (element) => observed.delete(element),
        request: run,
        run,
        disconnect() {
          disconnected = true;
          observed.clear();
        }
      };
    }
  };

  class Observer {
    /** @param {NonNullable<typeof callbacks.mutate>} callback */
    constructor(callback) {
      callbacks.mutate = callback;
    }

    observe() {}

    disconnect() {
      mutationDisconnected = true;
    }
  }

  const filename = join(root, "src/ui/client/layout/workspace-scroll.js");
  const require = createRequire(filename);
  const moduleExports = {};
  compileFunction(readFileSync(filename, "utf8"), ["exports", "require", "MutationObserver"])(moduleExports, (name) => name === "./measurement-coordinator" ? { geometry } : require(name), Observer);

  const { observeWorkspaceScroll } = /** @type {ReturnType<typeof load>} */ (moduleExports);
  const elements = new Map([
    [WORKSPACE_SCROLL_PROJECTION.source, source],
    [WORKSPACE_SCROLL_PROJECTION.scrollbars, scrollbars]
  ]);

  const disconnect = observeWorkspaceScroll({
    querySelector: (selector) => elements.get(selector) ?? null
  });

  assert.equal(properties.get(WORKSPACE_SCROLL_PROJECTION.inlineRange), "300px");
  assert.equal(properties.get(WORKSPACE_SCROLL_PROJECTION.blockRange), "500px");
  assert.equal(properties.get(WORKSPACE_SCROLL_PROJECTION.inlineSize), "10px");
  assert.equal(sourceProperties.get(WORKSPACE_SCROLL_PROJECTION.blockSize), "9px");
  assert.equal(observed.size, 3);

  source.scrollTop = 120;
  source.scrollLeft = 70;
  source.dispatchEvent(new Event("scroll"));
  assert.equal(scrollbars.scrollTop, 120);
  assert.equal(scrollbars.scrollLeft, 70);

  scrollbars.scrollTop = 260;
  scrollbars.scrollLeft = 150;
  source.dispatchEvent(new Event("scroll"));
  scrollbars.dispatchEvent(new Event("scroll"));
  assert.equal(source.scrollTop, 260);
  assert.equal(source.scrollLeft, 150);

  const previous = source.children[0];
  source.children = [
    {}
  ];
  source.scrollHeight = 700;
  source.scrollWidth = 300;
  source.scrollLeft = 0;

  assert.ok(callbacks.mutate);
  callbacks.mutate([
    { target: source, type: "childList" }
  ]);

  assert.equal(observed.has(previous), false);
  assert.equal(observed.has(source.children[0]), true);
  assert.equal(properties.get(WORKSPACE_SCROLL_PROJECTION.inlineRange), "0px");
  assert.equal(properties.get(WORKSPACE_SCROLL_PROJECTION.blockRange), "300px");
  assert.equal(sourceProperties.get(WORKSPACE_SCROLL_PROJECTION.blockSize), "0px");
  assert.equal(scrollbars.scrollLeft, 0);

  disconnect();
  assert.equal(disconnected, true);
  assert.equal(mutationDisconnected, true);
  assert.equal(observed.size, 0);
  assert.equal(properties.size, 0);
  assert.equal(sourceProperties.size, 0);

  source.scrollTop = 40;
  source.dispatchEvent(new Event("scroll"));
  assert.equal(scrollbars.scrollTop, 260);
});

test(messages.logText("test.settings.anchor-observation"), () => {
  const { WORKSPACE_SCROLL_PROJECTION } = load(join(root, "src/config/ui/layout/shell.js"));
  const { settingsCategoryTarget } = load(join(root, "src/config/ui/navigation/navigation.js"));
  const observed = new Set();
  const selected = [];
  let scrollOffset = 0;
  let sectionHeight = 120;
  let disconnected = false;
  const workspace = {
    clientTop: 0,
    contains: (heading) => [...headings.values()].includes(heading)
  };
  const headings = new Map();
  for (const [index, category] of expectedCategories.entries()) headings.set(settingsCategoryTarget(category), {
    index,
    parentElement: {}
  });
  const documentRoot = {
    querySelector: (selector) => selector === WORKSPACE_SCROLL_PROJECTION.source ? workspace : null,
    ownerDocument: {
      getElementById: (id) => headings.get(id) ?? null
    }
  };

  const callbacks = {
    layout: () => {}
  };
  const geometry = {
    register(read, options) {
      assert.equal(options.resize, true);
      assert.equal(options.scroll, true);
      const run = () => {
        const write = read({
          rect: (element) => ({ top: element === workspace ? 20 : 36 + element.index * sectionHeight - scrollOffset }),
          style: () => ({ scrollPaddingTop: "16px" })
        });
        write?.();
      };
      callbacks.layout = run;
      return {
        observe: (element) => observed.add(element),
        run,
        disconnect() {
          disconnected = true;
          observed.clear();
        }
      };
    }
  };

  const { observeSettingsAnchor } = injected("src/ui/client/navigation/settings/anchor-observer.js", {
    "../../layout/measurement-coordinator": { geometry }
  });
  const disconnect = observeSettingsAnchor(documentRoot, (category) => selected.push(category));
  assert.deepEqual(selected, ["general"]);
  assert.equal(observed.size, 1 + 2 * expectedCategories.length);

  scrollOffset = 240;
  callbacks.layout();
  assert.deepEqual(selected, ["general", "interface"]);
  callbacks.layout();
  assert.equal(selected.length, 2);

  sectionHeight = 160;
  callbacks.layout();
  assert.deepEqual(selected, ["general", "interface", "window"]);
  scrollOffset = 2400;
  callbacks.layout();
  assert.equal(selected.at(-1), "debug");

  disconnect();
  assert.equal(disconnected, true);
  assert.equal(observed.size, 0);
  headings.delete(settingsCategoryTarget("debug"));
  assert.equal(observeSettingsAnchor(documentRoot, () => {}), undefined);
});

test(messages.logText("test.settings.motion-scale"), () => {
  const { ANIMATION_SPEEDS, motionScale, motionSuppressed, isAnimationSpeed } = load(join(root, "src/config/settings/interface/presentation.js"));

  for (const speed of ANIMATION_SPEEDS) {
    assert.equal(isAnimationSpeed(speed), true);
    assert.equal(motionScale({ uiAnimations: true, animationSpeed: speed }), 1 / speed);
    assert.equal(motionScale({ uiAnimations: false, animationSpeed: speed }), 0);
    assert.equal(motionScale({ uiAnimations: true, animationSpeed: speed }, true), 0);
  }
  assert.equal(isAnimationSpeed(0), false);

  let systemReduced = false;
  const { nativeMotionScale } = injected("src/app/lifecycle/windows/presentation/system-motion.js", {
    electron: {
      systemPreferences: {
        getAnimationSettings: () => ({ prefersReducedMotion: systemReduced })
      }
    }
  });

  for (const pauseInactive of [false, true]) {
    for (const syncReducedMotion of [false, true]) {
      for (const active of [false, true]) {
        for (const reducedMotion of [false, true]) {
          const suppressed = (pauseInactive && !active) || (syncReducedMotion && reducedMotion);
          systemReduced = reducedMotion;
          const preferences = { ...DEFAULT_PRESENTATION, pauseInactive, syncReducedMotion };
          assert.equal(nativeMotionScale(preferences, active), suppressed ? 0 : 1);
          assert.equal(nativeMotionScale({ ...preferences, uiAnimations: false }, active), 0);
          assert.equal(motionSuppressed({ pauseInactive, syncReducedMotion }, active, reducedMotion), suppressed);
          assert.equal(motionScale({ uiAnimations: false, animationSpeed: 1 }, suppressed), 0);
          assert.equal(motionScale({ uiAnimations: true, animationSpeed: 1 }, suppressed), suppressed ? 0 : 1);
        }
      }
    }
  }
});

test(messages.logText("test.settings.splash-motion"), async () => {
  const relative = "src/ui/client/images/splash-gif.ts";
  const filename = join(root, relative.replace(/\.ts$/u, ".js"));
  mkdirSync(dirname(filename), { recursive: true });
  writeFileSync(filename, ts.transpileModule(readFileSync(requirePath(relative), "utf8"), { compilerOptions }).outputText);
  const require = createRequire(filename);
  const moduleExports = {};
  let reduced = true;
  /** @type {{ started?: () => void; motionChanged?: () => void }} */
  const callbacks = {};
  let closed = false;
  let nextTimer = 0;
  const timers = new Map();
  const drawn = [];
  const events = [];
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({
      clearRect() {},
      drawImage: (frame) => drawn.push(frame.index)
    })
  };
  const substitutions = {
    "../icons/crop": {
      drawIconCrop: () => true
    },
    "./gif": {
      openGifBuffer: async () => ({
        metadata: { width: 1, height: 1, frameCount: 2 },
        decoder: {
          tracks: {
            selectedTrack: { repetitionCount: 0 }
          },
          close: () => {
            closed = true;
          }
        }
      }),
      decodeTimedGifFrame: async (_source, index) => ({
        duration: 100000,
        bitmap: {
          index,
          close() {}
        }
      })
    },
    "../motion/system-preference": {
      readReducedMotion: () => reduced,
      subscribeReducedMotion: (callback) => {
        callbacks.motionChanged = callback;
        return () => {
          callbacks.motionChanged = undefined;
        };
      }
    }
  };
  const mockWindow = {
    setTimeout: (callback) => {
      timers.set(++nextTimer, callback);
      return nextTimer;
    },
    clearTimeout: (id) => timers.delete(id),
    addEventListener() {},
    removeEventListener() {}
  };
  compileFunction(readFileSync(filename, "utf8"), ["exports", "require", "window", "document"])(moduleExports, (name) => Object.hasOwn(substitutions, name) ? substitutions[name] : require(name), mockWindow, {
    createElement: () => canvas
  });

  const { prepareSplashGif } = /** @type {typeof import("../../../../../src/ui/client/images/splash-gif.js")} */ (moduleExports);
  const api = /** @type {import("../../../../../src/config/ipc/contract.js").SplashApi} */ (/** @type {unknown} */ ({
    onStart: (callback) => {
      callbacks.started = callback;
      return () => {
        callbacks.started = undefined;
      };
    },
    playback: (result) => events.push(result)
  }));

  const { SPLASH_PLAYBACK } = load(join(root, "src/config/ipc/channels.js"));
  const player = await prepareSplashGif(new ArrayBuffer(0), 1, "infinite", api, true);

  assert.ok(callbacks.started);
  callbacks.started();
  assert.deepEqual(drawn, [0]);
  assert.equal(timers.size, 0);
  assert.deepEqual(events, []);

  reduced = false;
  assert.ok(callbacks.motionChanged);
  callbacks.motionChanged();
  assert.equal(timers.size, 1);
  assert.deepEqual(events, [SPLASH_PLAYBACK.started]);

  const [id, callback] = timers.entries().next().value;
  timers.delete(id);
  callback();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(drawn, [0, 1]);

  reduced = true;
  assert.ok(callbacks.motionChanged);
  callbacks.motionChanged();
  assert.equal(timers.size, 0);

  reduced = false;
  assert.ok(callbacks.motionChanged);
  callbacks.motionChanged();
  assert.equal(timers.size, 1);
  assert.deepEqual(events, [SPLASH_PLAYBACK.started]);

  player.close();
  assert.equal(timers.size, 0);
  assert.equal(closed, true);
  assert.equal(callbacks.started, undefined);
  assert.equal(callbacks.motionChanged, undefined);
});

test(messages.logText("test.settings.native-fade"), async () => {
  const { fade } = load(join(root, "src/app/lifecycle/windows/presentation/animation.js"));
  const values = [];
  const window = {
    isDestroyed: () => false,
    setOpacity: (value) => values.push(value)
  };

  assert.equal(await fade(window, 0, 1, 0), true);
  assert.equal(values.at(-1), 1);

  assert.equal(await fade(window, 0, 1, 0, () => false), false);
  assert.equal(values.length, 1);
  assert.equal(await fade(window, 0, 1, 100, undefined, () => true), true);
  assert.equal(values.at(-1), 1);

  await assert.rejects(() => fade({
    ...window,
    setOpacity: () => {
      throw new ApplicationFailure({ id: "error.desktop.apply" });
    }
  }, 0, 1, 0), errorId("error.desktop.apply"));
});
