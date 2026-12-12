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
import { compilerOptions } from "../../helpers/config/compilation.mjs";
import { root, load, injected } from "../../fixtures/settings/runtime.fixture.mjs";
import { DEFAULT_APPEARANCE, restoreAppearance, APPEARANCE_STORAGE } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings } from "../../fixtures/settings/persistence.fixture.mjs";
import { ApplicationFailure, errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { assertNaturalLog } from "../../helpers/diagnostic-assertions.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { DEFAULT_PRESENTATION, isPresentationValues, sidebarObserved, DEFAULT_INTERFACE } from "../../fixtures/settings/interface.fixture.mjs";
import { expectedCategories } from "../../fixtures/settings/navigation.fixture.mjs";
import { motionAndGeometryCases as testData } from "../../fixtures/settings/interface/motion-and-geometry.fixture.mjs";

test(messages.logText("test.settings.presentation"), () => {
  const samples = testData.settingsPresentation;
  const baseAppearance = { ...DEFAULT_APPEARANCE };
  delete baseAppearance.presentation;
  const { pauseInactive, syncReducedMotion, ...legacyPresentation } = DEFAULT_PRESENTATION;

  assert.equal(pauseInactive, false);
  assert.equal(syncReducedMotion, true);
  assert.deepEqual(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    presentation: { ...legacyPresentation, pauseInactive: samples.pauseInactive }
  })?.presentation, { ...DEFAULT_PRESENTATION, pauseInactive: samples.pauseInactive });
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    presentation: { ...legacyPresentation, syncReducedMotion: samples.syncReducedMotion }
  }), null);
  assert.deepEqual(restoreAppearance({ ...DEFAULT_APPEARANCE, presentation: legacyPresentation }), DEFAULT_APPEARANCE);
  assert.equal(isPresentationValues(legacyPresentation), false);
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    presentation: { ...legacyPresentation, pauseInactive: samples.pauseInactiveYes }
  }), null);

  assert.equal(DEFAULT_PRESENTATION.scrollbars, samples.expectedScrollbars);
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    presentation: { ...DEFAULT_PRESENTATION, scrollbars: samples.scrollbars }
  })?.presentation.scrollbars, samples.expectedScrollbarsAuto);
  assert.deepEqual(restoreAppearance(baseAppearance), DEFAULT_APPEARANCE);
  assert.equal(isPresentationValues({ ...DEFAULT_PRESENTATION, statusBar: samples.statusBar }), false);

  for (const legacyVisibility of samples.legacyVisibilityCases()) {
    assert.deepEqual(restoreAppearance({
      ...DEFAULT_APPEARANCE,
      presentation: { ...DEFAULT_PRESENTATION, statusBar: legacyVisibility }
    })?.presentation, DEFAULT_PRESENTATION);
  }

  const presentation = { ...DEFAULT_PRESENTATION, pauseInactive: samples.pauseInactive, syncReducedMotion: samples.syncReducedMotionDisabled };
  const path = join(root, samples.joinSecond);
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

  assert.equal(saved.logs.at(samples.at).message.id, samples.expectedId);
  for (const id of samples.idCases()) {
    const log = saved.logs.find((entry) => entry.message.id === "log.interface.saved" && entry.message.params?.setting?.id === id);
    assert.ok(log);
    assertNaturalLog(log.message);
  }

  const observed = { revision: saved.appearanceRevision, values: DEFAULT_INTERFACE, sidebar: sidebarObserved, presentation };
  assert.deepEqual(application.confirmInterface({ ...observed, revision: initial.appearanceRevision }), saved);
  const applied = application.confirmInterface(observed);
  assert.equal(applied.logs.at(samples.at).message.id, samples.expectedIdLogInterfaceApplied);
  assertNaturalLog(applied.logs.at(samples.at).message);
  for (const id of samples.idCases()) {
    const log = applied.logs.find((entry) => entry.message.id === "log.interface.applied" && entry.message.params?.setting?.id === id);
    assert.ok(log);
    assertNaturalLog(log.message);
  }
  assert.deepEqual(application.confirmInterface(observed), applied);
});

test(messages.logText("test.settings.geometry-observation"), () => {
  const samples = testData.settingsGeometryObservation;
  const filename = join(root, "src/ui/client/layout/measurement-coordinator.js");
  const moduleExports = {};
  const listeners = new Map();
  const notifications = [];
  const events = [];
  const element = {
    getBoundingClientRect() {
      events.push(samples.push);
      return samples.returnedValue();
    }
  };
  const mockWindow = {
    innerWidth: samples.innerWidth,
    innerHeight: samples.innerHeight,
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
      events.push(samples.pushDisconnect);
    }
  }

  compileFunction(readFileSync(filename, "utf8"), samples.compileFunctionSecond())(moduleExports, mockWindow, Observer, () => {
    events.push(samples.pushStyle);
    return samples.returnedValueWidth();
  });

  const { geometry } = /** @type {ReturnType<typeof load>} */ (moduleExports);
  const first = geometry.register((stage) => {
    events.push(samples.pushReadFirst);
    assert.equal(stage.rect(element).width, samples.expectedWidth);
    assert.equal(stage.style(element).width, samples.expectedWidthValue100px);
    return () => {
      events.push(samples.pushWriteFirst);
      return (next) => {
        events.push(samples.pushReadAfterWrite);
        assert.equal(next.rect(element).height, samples.expectedHeight);
      };
    };
  }, samples.registerSecond());
  const second = geometry.register((stage) => {
    events.push(samples.pushReadSecond);
    assert.equal(stage.rect(element).height, samples.expectedHeight);
    assert.equal(stage.style(element).width, samples.expectedWidthValue100px);
    return () => {
      events.push(samples.pushWriteSecond);
    };
  }, samples.registerSecond());

  listeners.get(samples.get)();
  assert.deepEqual(events, samples.expectedEvents());

  first.disconnect();
  second.disconnect();
  assert.equal(listeners.size, 0);

  events.length = samples.length;
  const border = geometry.register((stage) => {
    assert.equal(stage.borderBox(element)?.blockSize, samples.expectedBlockSize);
  });

  border.observe(element, samples.observeSecond);
  assert.equal(notifications.length, 1);
  notifications[0]([
    { target: element, borderBoxSize: samples.borderBoxSize() }
  ]);
  assert.deepEqual(events, samples.expectedEvents2());

  border.disconnect();
  assert.deepEqual(events, samples.expectedEvents3());
  assert.equal(listeners.size, 0);

  const { observeShell } = injected("src/ui/client/layout/shell-observer.js", {
    "./measurement-coordinator": { geometry }
  });

  let footerHeight = samples.footerHeight;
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
  assert.equal(projected.get(SHELL_GEOMETRY_PROJECTION.footerHeight), samples.expectedGet);

  footerHeight = samples.footerHeightValue545;
  notifications.at(samples.at)([
    {
      target: footer,
      borderBoxSize: [
        { inlineSize: samples.inlineSize, blockSize: footerHeight }
      ]
    }
  ]);
  assert.equal(projected.get(SHELL_GEOMETRY_PROJECTION.footerHeight), samples.expectedGetValue545px);

  disconnectShell();
  assert.equal(projected.size, 0);
  assert.equal(listeners.size, 0);

  elements.delete(SHELL_GEOMETRY_PROJECTION.footer);
  assert.equal(observeShell(documentRoot), undefined);
  assert.equal(projected.size, 0);
});

test(messages.logText("test.settings.workspace-scroll"), () => {
  const samples = testData.settingsWorkspaceScroll;
  const { WORKSPACE_SCROLL_PROJECTION } = load(join(root, "src/config/ui/layout/shell.js"));
  const observed = new Set();
  const properties = new Map();
  const sourceProperties = new Map();
  const source = Object.assign(new EventTarget(), {
    children: samples.children(),
    scrollLeft: samples.scrollLeft,
    scrollTop: samples.scrollTop,
    scrollWidth: samples.scrollWidth,
    scrollHeight: samples.scrollHeight,
    clientWidth: samples.clientWidth,
    clientHeight: samples.clientHeight,
    offsetWidth: samples.offsetWidth,
    style: {
      getPropertyValue: (property) => sourceProperties.get(property) ?? "",
      setProperty: (property, value) => sourceProperties.set(property, value),
      removeProperty: (property) => sourceProperties.delete(property)
    }
  });

  const scrollbars = Object.assign(new EventTarget(), {
    scrollLeft: samples.scrollLeft,
    scrollTop: samples.scrollTop,
    style: {
      getPropertyValue: (property) => properties.get(property) ?? "",
      setProperty: (property, value) => properties.set(property, value),
      removeProperty: (property) => properties.delete(property)
    }
  });

  const style = {
    borderLeftWidth: samples.borderLeftWidth,
    borderRightWidth: samples.borderRightWidth,
    overflowX: samples.overflowX,
    overflowY: samples.overflowY,
    getPropertyValue: (property) => property === WORKSPACE_SCROLL_PROJECTION.scrollbarSize ? samples.getPropertyValue : samples.getPropertyValueEmpty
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
  compileFunction(readFileSync(filename, "utf8"), samples.compileFunctionSecond())(moduleExports, (name) => name === "./measurement-coordinator" ? { geometry } : require(name), Observer);

  const { observeWorkspaceScroll } = /** @type {ReturnType<typeof load>} */ (moduleExports);
  const elements = new Map([
    [WORKSPACE_SCROLL_PROJECTION.source, source],
    [WORKSPACE_SCROLL_PROJECTION.scrollbars, scrollbars]
  ]);

  const disconnect = observeWorkspaceScroll({
    querySelector: (selector) => elements.get(selector) ?? null
  });

  assert.equal(properties.get(WORKSPACE_SCROLL_PROJECTION.inlineRange), samples.expectedGet);
  assert.equal(properties.get(WORKSPACE_SCROLL_PROJECTION.blockRange), samples.expectedGetValue500px);
  assert.equal(properties.get(WORKSPACE_SCROLL_PROJECTION.inlineSize), samples.expectedGetValue10px);
  assert.equal(sourceProperties.get(WORKSPACE_SCROLL_PROJECTION.blockSize), samples.expectedGetValue9px);
  assert.equal(observed.size, samples.expectedSize);

  source.scrollTop = samples.scrollTopValue120;
  source.scrollLeft = samples.scrollLeftValue70;
  source.dispatchEvent(new Event(samples.event));
  assert.equal(scrollbars.scrollTop, samples.expectedScrollTop);
  assert.equal(scrollbars.scrollLeft, samples.expectedScrollLeft);

  scrollbars.scrollTop = samples.scrollTopValue260;
  scrollbars.scrollLeft = samples.scrollLeftValue150;
  source.dispatchEvent(new Event(samples.event));
  scrollbars.dispatchEvent(new Event(samples.event));
  assert.equal(source.scrollTop, samples.expectedScrollTopValue260);
  assert.equal(source.scrollLeft, samples.expectedScrollLeftValue150);

  const previous = source.children[0];
  source.children = samples.children2();
  source.scrollHeight = samples.scrollHeightValue700;
  source.scrollWidth = samples.scrollWidthValue300;
  source.scrollLeft = samples.scrollLeft;

  assert.ok(callbacks.mutate);
  callbacks.mutate([
    { target: source, type: samples.type }
  ]);

  assert.equal(observed.has(previous), false);
  assert.equal(observed.has(source.children[0]), true);
  assert.equal(properties.get(WORKSPACE_SCROLL_PROJECTION.inlineRange), samples.expectedGetValue0px);
  assert.equal(properties.get(WORKSPACE_SCROLL_PROJECTION.blockRange), samples.expectedGet);
  assert.equal(sourceProperties.get(WORKSPACE_SCROLL_PROJECTION.blockSize), samples.expectedGetValue0px);
  assert.equal(scrollbars.scrollLeft, 0);

  disconnect();
  assert.equal(disconnected, true);
  assert.equal(mutationDisconnected, true);
  assert.equal(observed.size, 0);
  assert.equal(properties.size, 0);
  assert.equal(sourceProperties.size, 0);

  source.scrollTop = samples.scrollTopValue40;
  source.dispatchEvent(new Event(samples.event));
  assert.equal(scrollbars.scrollTop, samples.expectedScrollTopValue260);
});

test(messages.logText("test.settings.anchor-observation"), () => {
  const samples = testData.settingsAnchorObservation;
  const { WORKSPACE_SCROLL_PROJECTION } = load(join(root, "src/config/ui/layout/shell.js"));
  const { settingsCategoryTarget } = load(join(root, "src/config/ui/navigation/navigation.js"));
  const observed = new Set();
  const selected = [];
  let scrollOffset = 0;
  let sectionHeight = samples.sectionHeight;
  let disconnected = false;
  const workspace = {
    clientTop: samples.clientTop,
    contains: (heading) => [...headings.values()].includes(heading)
  };
  const headings = new Map();
  for (const [index, category] of expectedCategories.entries()) headings.set(settingsCategoryTarget(category), { index, parentElement: samples.parentElement() });
  const documentRoot = {
    querySelector: (selector) => selector === WORKSPACE_SCROLL_PROJECTION.source ? workspace : samples.querySelector,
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
          rect: (element) => ({ top: element === workspace ? samples.top : 36 + element.index * sectionHeight - scrollOffset }),
          style: () => (samples.style())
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
  assert.deepEqual(selected, samples.expectedSelected());
  assert.equal(observed.size, 1 + 2 * expectedCategories.length);

  scrollOffset = samples.scrollOffset;
  callbacks.layout();
  assert.deepEqual(selected, samples.expectedSelected2());
  callbacks.layout();
  assert.equal(selected.length, samples.expectedLength);

  sectionHeight = samples.sectionHeightValue160;
  callbacks.layout();
  assert.deepEqual(selected, samples.expectedSelected3());
  scrollOffset = samples.scrollOffsetValue2400;
  callbacks.layout();
  assert.equal(selected.at(samples.at), samples.expectedAt);

  disconnect();
  assert.equal(disconnected, true);
  assert.equal(observed.size, 0);
  headings.delete(settingsCategoryTarget(samples.settingsCategoryTarget));
  assert.equal(observeSettingsAnchor(documentRoot, () => {}), undefined);
});

test(messages.logText("test.settings.motion-scale"), () => {
  const samples = testData.settingsMotionScale;
  const { ANIMATION_SPEEDS, motionScale, motionSuppressed, isAnimationSpeed } = load(join(root, "src/config/settings/interface/presentation.js"));

  for (const speed of ANIMATION_SPEEDS) {
    assert.equal(isAnimationSpeed(speed), true);
    assert.equal(motionScale({ uiAnimations: samples.uiAnimations, animationSpeed: speed }), 1 / speed);
    assert.equal(motionScale({ uiAnimations: samples.uiAnimationsDisabled, animationSpeed: speed }), 0);
    assert.equal(motionScale({ uiAnimations: samples.uiAnimations, animationSpeed: speed }, samples.motionScaleSecond), 0);
  }
  assert.equal(isAnimationSpeed(samples.isAnimationSpeed), false);

  let systemReduced = false;
  const { nativeMotionScale } = injected("src/app/lifecycle/windows/presentation/system-motion.js", {
    electron: {
      systemPreferences: {
        getAnimationSettings: () => ({ prefersReducedMotion: systemReduced })
      }
    }
  });

  for (const pauseInactive of samples.pauseInactiveCases()) {
    for (const syncReducedMotion of samples.syncReducedMotionCases()) {
      for (const active of samples.activeCases()) {
        for (const reducedMotion of samples.reducedMotionCases()) {
          const suppressed = (pauseInactive && !active) || (syncReducedMotion && reducedMotion);
          systemReduced = reducedMotion;
          const preferences = { ...DEFAULT_PRESENTATION, pauseInactive, syncReducedMotion };
          assert.equal(nativeMotionScale(preferences, active), suppressed ? samples.expectedNativeMotionScale : samples.expectedNativeMotionScaleValue1);
          assert.equal(nativeMotionScale({ ...preferences, uiAnimations: samples.uiAnimationsDisabled }, active), 0);
          assert.equal(motionSuppressed({ pauseInactive, syncReducedMotion }, active, reducedMotion), suppressed);
          assert.equal(motionScale(samples.motionScale(), suppressed), 0);
          assert.equal(motionScale(samples.motionScaleUiAnimationsAnimationSpeed(), suppressed), suppressed ? samples.expectedMotionScale : samples.expectedMotionScaleValue1);
        }
      }
    }
  }
});

test(messages.logText("test.settings.splash-motion"), async () => {
  const samples = testData.settingsSplashMotion;
  const relative = "src/ui/client/images/splash-gif.ts";
  const filename = join(root, relative.replace(samples.replace(), samples.replaceSecond));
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
    width: samples.width,
    height: samples.height,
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
        metadata: samples.metadata(),
        decoder: {
          tracks: samples.tracks(),
          close: () => {
            closed = true;
          }
        }
      }),
      decodeTimedGifFrame: async (_source, index) => ({
        duration: samples.duration,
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
  compileFunction(readFileSync(filename, "utf8"), samples.compileFunctionSecond())(moduleExports, (name) => Object.hasOwn(substitutions, name) ? substitutions[name] : require(name), mockWindow, {
    createElement: () => canvas
  });

  const { prepareSplashGif } = /** @type {typeof import("../../../../../src/ui/client/images/splash-gif.js")} */ (moduleExports);
  const api = /** @type {import("../../../../../src/config/ipc/schemas/contract.js").SplashApi} */ (/** @type {unknown} */ ({
    onStart: (callback) => {
      callbacks.started = callback;
      return () => {
        callbacks.started = undefined;
      };
    },
    playback: (result) => events.push(result)
  }));

  const { SPLASH_PLAYBACK } = load(join(root, "src/constants/ipc.js"));
  const player = await prepareSplashGif(new ArrayBuffer(samples.arrayBuffer), samples.prepareSplashGifSecond, samples.prepareSplashGifThird, api, samples.prepareSplashGifFifth);

  assert.ok(callbacks.started);
  callbacks.started();
  assert.deepEqual(drawn, samples.expectedDrawn());
  assert.equal(timers.size, 0);
  assert.deepEqual(events, samples.expectedEvents());

  reduced = false;
  assert.ok(callbacks.motionChanged);
  callbacks.motionChanged();
  assert.equal(timers.size, 1);
  assert.deepEqual(events, [SPLASH_PLAYBACK.started]);

  const [id, callback] = timers.entries().next().value;
  timers.delete(id);
  callback();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(drawn, samples.expectedDrawn2());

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
  const samples = testData.settingsNativeFade;
  const { fade } = load(join(root, "src/app/lifecycle/windows/presentation/animation.js"));
  const values = [];
  const window = {
    isDestroyed: () => false,
    setOpacity: (value) => values.push(value)
  };

  assert.equal(await fade(window, samples.fadeSecond, samples.fadeThird, samples.fadeFourth), true);
  assert.equal(values.at(samples.at), 1);

  assert.equal(await fade(window, samples.fadeSecond, samples.fadeThird, samples.fadeFourth, () => false), false);
  assert.equal(values.length, 1);
  assert.equal(await fade(window, samples.fadeSecond, samples.fadeThird, samples.fadeFourthValue100, undefined, () => true), true);
  assert.equal(values.at(samples.at), 1);

  await assert.rejects(() => fade({
    ...window,
    setOpacity: () => {
      throw new ApplicationFailure(samples.applicationFailure());
    }
  }, samples.fadeSecond, samples.fadeThird, samples.fadeFourth), errorId("error.desktop.apply"));
});
