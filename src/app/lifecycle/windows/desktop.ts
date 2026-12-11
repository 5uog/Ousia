/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { app, BrowserWindow, dialog, Menu, screen, session } from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { confirmationContent, showNativeConfirmation, unavailableConfirmation } from "../../ipc/services/dialogs/confirmation";
import { APP_FILES, DEVELOPMENT_RESTART, PRODUCT } from "../../../config/app/paths";
import { terminalLanguage, TERMINAL_LANGUAGE_ENVIRONMENT } from "../../../config/app/terminal";
import { failureDiagnostic, translate } from "../../../config/shared/messages/catalog";
import { COMPOSITOR_SETTLE, SPLASH, WINDOW, WINDOW_OPACITY, WINDOW_SECURITY, SOUND_AUTOPLAY_POLICY, FOLLOW_ACTIVE_OPACITY, opacityFraction, opacityPercent } from "../../../config/app/desktop/window";
import { ApplicationFailure, diagnosticOf, failureDetailOf } from "../../../config/shared/messages/failure";
import type { Jobs } from "../../../jobs/entry";
import type { Runtime } from "../../../runtime/entry";
import type { Storage } from "../../../storage/entry";
import type { LicenceAcceptance } from "../../startup/licensing";
import type { Application } from "../../startup/composition";
import { registerIpc } from "../../ipc/register";
import type { DesktopSettings } from "../../startup/settings/desktop-settings";
import { createLoginRegistration } from "../login/login";
import { createTrayController } from "../tray";
import { createExitConfirmation } from "../exit-confirmation";
import { deferredSignal, waitForStartup } from "./startup/readiness";
import { positionSplash, showSplash } from "./startup/splash";
import type { StartupSplash } from "./startup/splash";
import { defaultApplicationIcon } from "../../icons/native-image";
import type { WindowsShellIdentity } from "../../icons/windows-shell";
import { protectWindow } from "./security";
import { delay, fade } from "./presentation/animation";
import { setDesktopIcon, setDockVisibility, setWindowPresence } from "./presentation/presence";
import { canPositionWindow } from "./state/platform";
import { applyStartupWindowState } from "./state/startup-state";
import type { createWindowGeometry } from "./state/geometry";
import { createWindowTopmost } from "./state/topmost";
import { createWindowSizeLock } from "./state/size-lock";
import { connectWindowOpacity } from "./presentation/opacity";
import { createWindowTitleBar } from "./presentation/title-bar";
import { DESKTOP_PLATFORMS, MACOS_QUIT_ACCELERATOR } from "../../../config/app/desktop/platform";
import { SPLASH_PRESENTATION } from "../../../config/ipc/channels";
import { nativeMotionScale } from "./presentation/system-motion";
import { desktopLogValue, presenceLogSubject } from "../../../config/settings/desktop/desktop-label";

export async function startDesktop(application: Application, onFailure: (error: unknown) => void, storage: Storage, jobs: Jobs, runtime: Runtime, initialSplash: StartupSplash | undefined, desktopSettings: DesktopSettings, geometry: ReturnType<typeof createWindowGeometry>, startupRevealRequested = false, licence?: LicenceAcceptance, registerWindowReveal?: (reveal: () => void) => void, windowsShell?: WindowsShellIdentity) {
  const defaultIcon = defaultApplicationIcon();
  const icon = () => application.applicationIconImage() ?? defaultIcon;

  let current: BrowserWindow | null = null;
  let activeConfirmation: ReturnType<typeof registerIpc> | null = null;

  let topmostReady = false;
  const topmost = createWindowTopmost(() => topmostReady ? current : null);

  let opacityReady = false;
  const supportsFade = process.platform !== DESKTOP_PLATFORMS.linux;
  const opacity = connectWindowOpacity(desktopSettings, () => opacityReady ? current : null, supportsFade);
  let fadeAttempt: symbol | undefined;
  desktopSettings.connect("windowFade", () => undefined);

  let sizeLockReady = false;
  const sizeLock = createWindowSizeLock(() => sizeLockReady ? current : null);

  let quitting = false;
  let restartDevelopment = false;
  let opening = false;
  let initialOpening = true;

  let desktopReadyToOpen = false;
  const initialPresentation = deferredSignal();
  let openingCompletion: ReturnType<typeof deferredSignal> | null = null;
  let revealRequested = startupRevealRequested;
  let startupStatePending = true;
  let shownGeometry: ReturnType<typeof geometry.initialOptions> | null = null;
  let geometryObserved = false;
  let presenceAttempt: symbol | undefined;
  let presenceOutcome: {
    window: BrowserWindow;
    requested: boolean;
    effective: boolean | null
  } | undefined;

  const startupPreferences = desktopSettings.snapshot();
  const backgroundPreference = desktopSettings.get("background");
  const startupState = desktopSettings.get("startupState");
  const startupFocusPreference = desktopSettings.get("startupFocus");
  const positionAvailable = canPositionWindow();

  let startupSplash = initialSplash;
  const login = createLoginRegistration();

  const updateDisplays = () => {
    application.setDisplays(geometry.displays());
    const window = current;
    if (sizeLockReady && window && !window.isDestroyed() && desktopSettings.get("sizeLocked")) {
      try {
        geometry.recover(window);
      } catch (error) {
        application.log({ id: "log.window.geometry.recovery.failed" }, "warning", failureDiagnostic(application.snapshot().appearance.language, { id: "error.desktop.apply" }, failureDetailOf(error)));
      }
    }
  };
  updateDisplays();

  const html = join(__dirname, APP_FILES.html);
  const url = pathToFileURL(html).href;
  const mayEnumerateFonts = (contents: BrowserWindow["webContents"] | null, permission: string, mainFrame: boolean, requestingUrl?: string) => permission === "local-fonts" && mainFrame && current !== null && !current.isDestroyed() && contents !== null && contents === current.webContents && contents.mainFrame.url === url && (requestingUrl === undefined || requestingUrl === url);

  session.defaultSession.setPermissionCheckHandler((contents, permission, _origin, details) => mayEnumerateFonts(contents, permission, details.isMainFrame, details.requestingUrl));
  session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => callback(mayEnumerateFonts(contents, permission, details.isMainFrame, details.requestingUrl)));

  const exitConfirmation = createExitConfirmation({
    enabled: () => desktopSettings.get("confirmQuit"),
    stopping: () => quitting,
    confirm: async () => {
      if (desktopSettings.get("confirmationStyle") === "application") {
        await initialPresentation.promise;
        await openingCompletion?.promise;
        if (quitting) return false;
      }

      const previousWindow = current && !current.isDestroyed() ? current : null;
      const previousVisibility = previousWindow?.isVisible() ?? false;
      const previousMinimized = previousWindow?.isMinimized() ?? false;
      const revealForConfirmation = desktopSettings.get("confirmationStyle") === "application" && (!previousVisibility || previousMinimized);
      let accepted = false;

      try {
        if (revealForConfirmation) {
          await reveal(true);
          if (!current || current.isDestroyed() || !current.isVisible() || current.isMinimized()) throw unavailableConfirmation();
        }
        if (activeConfirmation) accepted = await activeConfirmation.confirm("quit");
        else if (desktopSettings.get("confirmationStyle") === "system") accepted = await showNativeConfirmation(dialog, null, confirmationContent(application.snapshot().appearance.language, "quit"));
        else throw unavailableConfirmation();

        return accepted;
      } finally {
        if (revealForConfirmation && !accepted && !quitting && current && !current.isDestroyed() && current === previousWindow) {
          if (previousMinimized) current.minimize();
          else if (!previousVisibility) current.hide();
        }
      }
    },
    exit: () => app.quit(),
    log: (id) => application.log({ id }),
    failure: (error) => application.log({ id: "error.app.quit.confirmation" }, "error", failureDetailOf(error))
  });

  function quit() {
    if (licence?.pending()) {
      app.quit();
      return;
    }

    void exitConfirmation.request();
  }

  let menuLanguage = application.snapshot().appearance.language;
  const synchronizeMenu = () => {
    Menu.setApplicationMenu(process.platform === DESKTOP_PLATFORMS.mac ? Menu.buildFromTemplate([
      {
        role: "appMenu",
        submenu: [
          { role: "about" },
          { type: "separator" },
          { role: "services" },
          { type: "separator" },
          { role: "hide" },
          { role: "hideOthers" },
          { role: "unhide" },
          { type: "separator" },
          { label: translate(menuLanguage, { id: "ui.quit" }), accelerator: MACOS_QUIT_ACCELERATOR, click: quit }
        ]
      },
      { role: "editMenu" },
      { role: "windowMenu" }
    ]) : null);
  };
  synchronizeMenu();

  const unsubscribeMenu = application.subscribe((snapshot) => {
    if (snapshot.appearance.language === menuLanguage) return;

    menuLanguage = snapshot.appearance.language;
    synchronizeMenu();
  });

  function restart(allowUpdate = false) {
    if (quitting || licence?.pending()) return;

    restartDevelopment = !app.isPackaged && process.argv.includes(DEVELOPMENT_RESTART.launchArgument);
    if (!restartDevelopment && !(allowUpdate && application.beginUpdateRestart())) app.relaunch();
    app.quit();
  }

  async function applyPresence(window: BrowserWindow, requested: boolean) {
    const attempt = Symbol();
    presenceAttempt = attempt;
    const relevant = () => presenceAttempt === attempt && current === window && !window.isDestroyed() && application.snapshot().appearance.showTaskbar === requested;
    const setting = presenceLogSubject(application.snapshot().presenceLabel);
    let effective: boolean | null;

    try {
      await setWindowPresence(window, requested);
      if (!relevant()) return false;

      effective = process.platform === DESKTOP_PLATFORMS.mac ? app.dock?.isVisible() ?? null : process.platform === DESKTOP_PLATFORMS.linux ? requested : null;
    } catch (error) {
      if (relevant()) {
        presenceOutcome = undefined;
        application.log({
          id: "log.desktop.failed",
          params: { setting }
        }, "warning", failureDiagnostic(application.snapshot().appearance.language, { id: "error.desktop.apply" }, failureDetailOf(error)));
      }

      return false;
    }

    if (presenceOutcome && presenceOutcome.window === window && presenceOutcome.requested === requested && presenceOutcome.effective === effective) return true;

    presenceOutcome = { window, requested, effective };
    if (effective === null) return true;

    if (effective !== requested) application.log({
      id: "log.desktop.failed",
      params: { setting }
    }, "warning", failureDiagnostic(application.snapshot().appearance.language, { id: "error.desktop.apply" }));
    else application.log({
      id: "log.desktop.applied",
      params: { setting, value: desktopLogValue(effective) }
    });

    return true;
  }

  async function completeStartupState(window: BrowserWindow, explicit: boolean) {
    if (!startupStatePending || window.isDestroyed()) return;

    startupStatePending = false;
    const requested = explicit && startupState === "minimized" ? "normal" : startupState;

    const actual = await applyStartupWindowState(window, requested);
    desktopSettings.recordEffective("startupState", actual, actual === requested ? undefined : "error.desktop.apply", startupPreferences.startupState.record.revision);
    if (requested !== startupState && actual === requested) application.log({ id: "log.window.startup_state.explicit_reveal" });
    application.desktopChanged();
  }

  function finalOpacity(window: BrowserWindow) {
    const inactive = desktopSettings.get("inactiveOpacity");
    return supportsFade ? opacityFraction(window.isFocused() || inactive === FOLLOW_ACTIVE_OPACITY ? desktopSettings.get("opacity") : inactive) : WINDOW_OPACITY.opaque;
  }

  function shouldFade() {
    return supportsFade && desktopSettings.get("windowFade") && nativeMotionScale(application.snapshot().appearance.presentation) > 0;
  }

  function preparePresentation(window: BrowserWindow) {
    opacityReady = false;
    if (!supportsFade) return;

    window.setOpacity(shouldFade() ? WINDOW_OPACITY.transparent : finalOpacity(window));
  }

  async function presentFade(window: BrowserWindow) {
    const attempt = Symbol();
    fadeAttempt = attempt;
    const { record } = desktopSettings.snapshot().windowFade;
    const windowMotion = () => {
      const values = application.snapshot().appearance.presentation;
      return nativeMotionScale(values, window.isFocused() && window.isVisible() && !window.isMinimized());
    };
    const scale = windowMotion();
    const enabled = record.value === true && supportsFade && scale > 0;

    const live = () => !quitting && current === window && !window.isDestroyed() && fadeAttempt === attempt;
    const relevant = () => live() && window.isVisible() && !window.isMinimized() && desktopSettings.snapshot().windowFade.record.revision === record.revision && windowMotion() === scale;

    let completed = false;
    let failure: unknown;
    let failed = false;

    opacityReady = false;
    try {
      if (enabled) completed = await fade(window, WINDOW_OPACITY.transparent, finalOpacity(window), SPLASH.mainFadeIn * scale, relevant);
      else completed = relevant();
    } catch (error) {
      failed = true;
      failure = error;
    }

    if (!live()) return;

    try {
      if (supportsFade) window.setOpacity(finalOpacity(window));
      if (failed && relevant()) {
        desktopSettings.recordEffective("windowFade", null, "error.desktop.apply", record.revision, failureDetailOf(failure));
      } else if (completed && relevant()) {
        const matches = !supportsFade || opacityPercent(window.getOpacity()) === opacityPercent(finalOpacity(window));
        if (!matches) desktopSettings.recordEffective("windowFade", null, "error.desktop.apply", record.revision);
        else if (!record.value || scale > 0 || !supportsFade) desktopSettings.recordEffective("windowFade", enabled, undefined, record.revision);
      }
    } catch (error) {
      if (relevant()) desktopSettings.recordEffective("windowFade", null, "error.desktop.apply", record.revision, failureDetailOf(error));
      throw error;
    } finally {
      opacityReady = true;
      await opacity.reconcile();
      application.desktopChanged();
    }
  }

  async function reveal(explicit: boolean) {
    if (quitting) return;
    if (!desktopReadyToOpen) {
      revealRequested ||= explicit;
      return;
    }

    if (opening) {
      revealRequested ||= explicit;
      if (startupSplash && !startupSplash.window.isDestroyed() && positionAvailable) startupSplash.window.showInactive();
      return;
    }

    if (current && !current.isDestroyed()) {
      const window = current;
      const restoring = explicit && (!window.isVisible() || window.isMinimized());

      await applyPresence(window, application.snapshot().appearance.showTaskbar);
      if (quitting || window.isDestroyed()) return;

      if (restoring) preparePresentation(window);
      if (window.isMinimized()) window.restore();
      window.show();

      if (restoring) await presentFade(window);
      if (quitting || window.isDestroyed()) return;

      if (!geometryObserved && shownGeometry) {
        await delay(COMPOSITOR_SETTLE);
        if (quitting || window.isDestroyed()) return;

        geometry.applied(window, shownGeometry);
        geometryObserved = true;
      }

      await completeStartupState(window, true);
      if (quitting || window.isDestroyed()) return;

      if (window.isMinimized()) window.restore();
      window.focus();

      sizeLockReady = true;
      await desktopSettings.applyStored("sizeLocked");
      if (quitting || window.isDestroyed()) return;

      topmostReady = true;
      await desktopSettings.applyStored("alwaysOnTop");

      if (!quitting && current === window && !window.isDestroyed()) {
        if (restoring && window.isVisible() && !window.isMinimized()) application.log({ id: "log.window.revealed" });
        else application.desktopChanged();
      }

      return;
    }

    opening = true;
    const completion = deferredSignal();
    openingCompletion = completion;

    try {
      const { appearance, applicationIcon } = application.snapshot();
      if (appearance.showSplash && !startupSplash && !(initialOpening && backgroundPreference && tray.visible() && !explicit && !revealRequested)) {
        const animation = appearance.playSplashGif && applicationIcon.selection === "custom" ? application.iconPreview()?.animation ?? null : null;
        const { display } = geometry.initialOptions();
        startupSplash = await showSplash(icon(), appearance.splashMinimumSeconds, display.workArea, animation, nativeMotionScale(appearance.presentation), appearance.splashSize, appearance, storage.appearance.read);
      }
      if (quitting) return;

      const background = initialOpening && backgroundPreference && tray.visible() && !explicit && !revealRequested;
      await openWindow(startupSplash, explicit || !initialOpening, background);
      initialOpening = false;
    } catch (error) {
      if (!quitting) throw error;
    } finally {
      if (startupSplash && !startupSplash.window.isDestroyed()) startupSplash.window.destroy();
      startupSplash = undefined;
      opening = false;

      try {
        if (revealRequested && !quitting) {
          revealRequested = false;
          await reveal(true);
        }
      } finally {
        if (openingCompletion === completion) openingCompletion = null;
        completion.notify();
      }
    }
  }

  async function openWindow(splash: StartupSplash | undefined, explicit: boolean, background: boolean) {
    const geometryOptions = geometry.initialOptions();
    const titleBar = desktopSettings.snapshot().titleBar.record;
    const titleBarStyle = desktopSettings.get("titleBar");
    const windowTitleBar = createWindowTitleBar(titleBarStyle, process.platform, application.snapshot());

    if (splash) positionSplash(splash.window, geometryOptions.display.workArea, splash.requestedSize);

    const window = new BrowserWindow({
      ...WINDOW,
      ...geometryOptions.options,
      ...windowTitleBar.options,
      alwaysOnTop: desktopSettings.get("alwaysOnTop"),
      title: PRODUCT.name,
      icon: icon(),
      show: false,
      opacity: supportsFade ? WINDOW_OPACITY.transparent : WINDOW_OPACITY.opaque,
      skipTaskbar: process.platform === DESKTOP_PLATFORMS.windows,
      webPreferences: { preload: join(__dirname, APP_FILES.preload), ...WINDOW_SECURITY, autoplayPolicy: SOUND_AUTOPLAY_POLICY }
    });

    window.webContents.setZoomMode("isolated");

    topmostReady = false;
    opacityReady = false;
    sizeLockReady = false;

    current = window;
    shownGeometry = geometryOptions;
    geometryObserved = false;

    let ready = false;
    let initialized = false;
    const rendererReady = deferredSignal();
    let titleBarObservation: boolean | null = null;
    let titleBarAttempt: symbol | undefined;

    function reconcileTitleBar() {
      const attempt = Symbol();
      titleBarAttempt = attempt;

      void delay(COMPOSITOR_SETTLE).then(() => {
        if (titleBarAttempt !== attempt || quitting || current !== window || window.isDestroyed() || !ready || !window.isVisible() || window.isMinimized() || window.isFullScreen() || titleBarObservation === null) return;

        const effective = titleBarObservation ? "custom" : titleBarStyle === "system" ? "system" : null;
        desktopSettings.recordEffective("titleBar", effective, effective === titleBarStyle ? undefined : "error.desktop.apply", titleBar.revision);
        application.desktopChanged();
      }).catch(onFailure);
    }

    const ipc = registerIpc(window, url, application, quit, restart, rendererReady.notify, storage, jobs, runtime, () => {
      if (!login.available() || !desktopSettings.get("login")) return null;
      const wasEnabled = login.read() === true;
      if (login.write(false) !== false) throw new ApplicationFailure({ id: "error.desktop.login" });

      return wasEnabled ? () => {
        if (login.write(true) !== true) throw new ApplicationFailure({ id: "error.desktop.login" });
      } : null;
    }, (visible) => {
      if (titleBarObservation === visible) return;

      titleBarObservation = visible;
      reconcileTitleBar();
    });

    activeConfirmation = ipc;
    let showTaskbar = application.snapshot().appearance.showTaskbar;
    let currentIcon = icon();

    const synchronizeIcon = () => {
      setDesktopIcon(window, currentIcon);
      try {
        windowsShell?.synchronize(window, currentIcon);
      } catch (error) {
        application.log({ id: "log.app.icon.shell.failed" }, "warning", diagnosticOf(error));
      }
    };

    synchronizeIcon();
    const unsubscribeAppearance = application.subscribe((snapshot) => {
      if (window.isDestroyed()) return;

      const { appearance } = snapshot;
      if (appearance.showTaskbar !== showTaskbar) {
        showTaskbar = appearance.showTaskbar;
        const requestedPresence = showTaskbar;
        void applyPresence(window, requestedPresence).then((applied) => {
          if (!applied || !ready || opening || quitting || current !== window || window.isDestroyed() || application.snapshot().appearance.showTaskbar !== requestedPresence) return;

          return desktopSettings.applyStored("alwaysOnTop").then(() => {
            if (!quitting && current === window && !window.isDestroyed()) application.desktopChanged();
          });
        }).catch(onFailure);
      }

      const nextIcon = icon();
      if (nextIcon !== currentIcon) {
        currentIcon = nextIcon;
        synchronizeIcon();
      }

      if (quitting || current !== window || window.isDestroyed()) return;

      try {
        windowTitleBar.synchronize(snapshot, (palette) => window.setTitleBarOverlay(palette));
      } catch (error) {
        application.log({ id: "log.window.title_bar.palette.failed" }, "warning", diagnosticOf(error));
      }
    });

    const updateVisibility = () => application.setVisible(ready && window.isVisible() && !window.isMinimized());
    window.on("show", updateVisibility);
    window.on("hide", updateVisibility);
    window.on("minimize", () => {
      if (!showTaskbar && tray.visible()) window.hide();

      updateVisibility();
    });
    window.on("restore", updateVisibility);

    window.on("show", reconcileTitleBar);
    window.on("restore", reconcileTitleBar);
    window.on("leave-full-screen", reconcileTitleBar);

    const reconcileOpacity = () => {
      if (!opacityReady || quitting || current !== window || window.isDestroyed()) return;

      void opacity.reconcile().then(() => {
        if (!quitting && current === window && !window.isDestroyed()) application.desktopChanged();
      }).catch(onFailure);
    };

    window.on("focus", reconcileOpacity);
    window.on("blur", reconcileOpacity);
    window.on("show", reconcileOpacity);
    window.on("restore", reconcileOpacity);

    const reconcileTopmost = () => {
      if (!ready || opening || quitting || current !== window || window.isDestroyed() || !window.isVisible() || window.isMinimized()) return;

      void desktopSettings.applyStored("alwaysOnTop").then(() => {
        if (!quitting && current === window && !window.isDestroyed()) application.desktopChanged();
      }).catch(onFailure);
    };

    window.on("show", reconcileTopmost);
    window.on("restore", reconcileTopmost);
    window.on("maximize", reconcileTopmost);
    window.on("unmaximize", reconcileTopmost);
    window.on("enter-full-screen", reconcileTopmost);
    window.on("leave-full-screen", reconcileTopmost);

    const reconcileSizeLock = () => {
      if (!sizeLockReady || quitting || current !== window || window.isDestroyed()) return;

      if (desktopSettings.get("sizeLocked")) {
        try {
          geometry.recover(window);
        } catch (error) {
          application.log({ id: "log.window.geometry.recovery.failed" }, "warning", failureDiagnostic(application.snapshot().appearance.language, { id: "error.desktop.apply" }, failureDetailOf(error)));
        }
      }

      void desktopSettings.applyStored("sizeLocked").then(() => {
        if (!quitting && current === window && !window.isDestroyed()) application.desktopChanged();
      }).catch(onFailure);
    };

    window.on("restore", reconcileSizeLock);
    window.on("unmaximize", reconcileSizeLock);
    window.on("leave-full-screen", reconcileSizeLock);

    protectWindow(window);

    window.webContents.on("render-process-gone", (_event, details) => {
      if (quitting) return;

      const diagnostic = JSON.stringify(details);
      application.log({ id: "log.renderer.failed" }, "error", diagnostic);
      console.error(translate(terminalLanguage(app.isPackaged ? undefined : process.env[TERMINAL_LANGUAGE_ENVIRONMENT], application.snapshot().appearance.language), { id: "log.renderer.failed" }), diagnostic);

      if (initialized && !window.isDestroyed()) {
        if (!tray.visible()) app.quit();
        else window.destroy();
      }
    });

    window.on("close", (event) => {
      if (quitting) return;

      event.preventDefault();
      if (ipc.presentingConfirmation()) return;
      if (licence?.pending()) {
        setImmediate(quit);
        return;
      }
      if (desktopSettings.snapshot().closeBehavior.application.effective === "tray" && tray.visible()) {
        const wasVisible = window.isVisible();
        window.hide();
        if (wasVisible && !window.isVisible()) application.log({ id: "log.window.hidden_to_tray" });
      } else setImmediate(quit);
    });

    window.once("closed", () => {
      unsubscribeAppearance();
      ipc.dispose();
      if (activeConfirmation === ipc) activeConfirmation = null;

      if (current === window) {
        topmostReady = false;
        opacityReady = false;
        sizeLockReady = false;
        current = null;

        application.setVisible(false);
        application.log({ id: "log.window.closed" });
      }
    });
    application.log({ id: "log.window.open" });

    function canReveal() {
      if (quitting) return false;
      if (window.isDestroyed()) throw new ApplicationFailure({ id: "error.app.startup_closed" });
      return true;
    }

    try {
      const painted = new Promise<void>((resolve) => window.once("ready-to-show", resolve));

      async function prepareWindow() {
        await Promise.all([window.loadFile(html), painted, rendererReady.promise]);
        if (!canReveal()) return;

        if (splash && !background && positionAvailable) positionSplash(splash.window, window.getBounds(), splash.requestedSize);
      }

      await waitForStartup(window, () => [prepareWindow(), ...(splash ? [splash.shown, splash.minimumElapsed] : [])]);
      if (!canReveal()) return;

      if (splash && !splash.window.isDestroyed() && splash.window.isVisible()) {
        const { width, height } = splash.window.getBounds();
        application.log({
          id: "log.splash.size.applied",
          params: { width, height }
        });
        application.log({ id: splash.presentation === SPLASH_PRESENTATION.animated ? "log.splash.animated" : "log.splash.static" });
        if (splash.backgroundFailure !== null) application.log({ id: "log.splash.background.fallback" }, "warning", splash.backgroundFailure || translate(application.snapshot().appearance.language, { id: "error.splash.background.invalid" }));
        else application.log({ id: `log.splash.background.${splash.backgroundMode}.applied` });
        if (splash.dedicatedRequested) {
          if (splash.dedicatedFailure !== null) application.log({ id: "log.splash.image.fallback" }, "warning", splash.dedicatedFailure || translate(application.snapshot().appearance.language, { id: "error.splash.image.invalid" }));
          else {
            application.log({ id: "log.splash.image.applied" });
            if (splash.fixedFrame !== null) application.log({
              id: "log.splash.gif.frame.applied",
              params: { frame: splash.fixedFrame }
            });
          }
        }
        if (!splash.dedicatedRequested && splash.gifRequested && splash.presentation === SPLASH_PRESENTATION.static) {
          application.log({ id: "log.splash.gif.fallback" }, "warning", translate(application.snapshot().appearance.language, { id: "ui.log.detail.splash.fallback" }));
        }
      }

      initialized = true;
      const motion = nativeMotionScale(application.snapshot().appearance.presentation);
      const crossfade = Boolean(splash && !splash.window.isDestroyed() && !background && positionAvailable && !application.snapshot().appearance.presentation.pauseInactive && shouldFade());

      if (crossfade) {
        preparePresentation(window);
        window.showInactive();
      }

      const splashFade = splash && !splash.window.isDestroyed() ? fade(splash.window, WINDOW_OPACITY.opaque, WINDOW_OPACITY.transparent, SPLASH.fadeOut * motion, undefined, () => nativeMotionScale(application.snapshot().appearance.presentation) === 0) : Promise.resolve();
      await Promise.all([splashFade, ...(crossfade ? [presentFade(window)] : [])]);
      if (!canReveal()) return;

      if (splash?.playback.started) {
        application.log({
          id: "log.splash.gif.speed.applied",
          params: { value: splash.speed }
        });
        application.log(typeof splash.repetition === "number" ? {
          id: "log.splash.gif.repetition.count.applied",
          params: { count: splash.repetition }
        } : { id: `log.splash.gif.repetition.${splash.repetition}.applied` });
      }
      if (splash?.playback.failed) application.log({ id: "log.splash.gif.fallback" }, "warning", splash.playback.diagnostic ?? undefined);
      if (splash && !splash.window.isDestroyed()) splash.window.destroy();

      await applyPresence(window, showTaskbar);
      if (!canReveal()) return;

      if (background && !revealRequested) {
        ready = true;
        // Geometry and activation cannot be verified before the first visible presentation.
        desktopSettings.recordEffective("background", true, undefined, startupPreferences.background.record.revision);
        application.desktopChanged();
        updateVisibility();
        application.log({ id: "log.window.ready" });
        return;
      }

      const startupFocus = startupFocusPreference;
      const explicitlyRevealed = explicit || revealRequested;
      const focus = explicitlyRevealed || (startupFocus && startupState !== "minimized");
      revealRequested = false;

      if (!crossfade) preparePresentation(window);
      if (focus) {
        window.show();
        window.focus();
      } else if (positionAvailable) window.showInactive();
      else window.show();

      if (!crossfade) await presentFade(window);
      if (!canReveal()) return;

      await delay(COMPOSITOR_SETTLE);
      if (!canReveal()) return;
      if (!explicit) desktopSettings.recordEffective("background", false, backgroundPreference && !tray.visible() ? "error.desktop.recovery" : undefined, startupPreferences.background.record.revision);

      ready = true;
      reconcileTitleBar();
      geometry.applied(window, geometryOptions);
      geometryObserved = true;

      await completeStartupState(window, explicitlyRevealed);
      if (!canReveal()) return;

      if (!explicitlyRevealed && startupState !== "minimized") {
        if (startupFocus) window.focus();
        await delay(COMPOSITOR_SETTLE);
        if (!canReveal()) return;
        const focused = window.isFocused();
        desktopSettings.recordEffective("startupFocus", focused, focused === startupFocus ? undefined : "error.desktop.apply", startupPreferences.startupFocus.record.revision);
      }

      topmostReady = true;
      sizeLockReady = true;

      await desktopSettings.applyStored("sizeLocked");
      if (!canReveal()) return;

      await desktopSettings.applyStored("alwaysOnTop");
      if (!canReveal()) return;

      application.desktopChanged();
      updateVisibility();

      application.log({ id: "log.window.ready" });
      console.info(translate(terminalLanguage(app.isPackaged ? undefined : process.env[TERMINAL_LANGUAGE_ENVIRONMENT], application.snapshot().appearance.language), { id: "log.window.ready" }));
    } catch (error) {
      if (!window.isDestroyed()) window.destroy();
      if (!quitting) throw error;
    }
  }

  const revealWindow = () => {
    void reveal(true).catch(onFailure);
  };
  app.on("second-instance", revealWindow);
  const tray = createTrayController(icon, application, revealWindow, quit);
  desktopSettings.setGuard(({ key, value }) => {
    if (key === "login" && !login.available()) throw new ApplicationFailure({ id: "error.desktop.unsupported" });
    if (key === "display" && typeof value === "number" && !geometry.displays().some(({ id }) => id === value)) throw new ApplicationFailure({ id: "error.invalid.request" });
    if (key === "background" && value === true && !tray.visible()) throw new ApplicationFailure({ id: "error.desktop.recovery" });
    if (key === "closeBehavior" && value === "tray" && !tray.visible()) throw new ApplicationFailure({ id: "error.desktop.recovery" });
    if (key === "tray" && value === false && (!application.snapshot().appearance.showTaskbar || desktopSettings.get("closeBehavior") === "tray" || desktopSettings.get("background") || (process.platform === DESKTOP_PLATFORMS.mac && !app.dock?.isVisible()))) throw new ApplicationFailure({ id: "error.desktop.recovery" });
  });

  desktopSettings.connect("confirmationStyle", (value) => value, () => desktopSettings.get("confirmationStyle"));
  await desktopSettings.applyStored("confirmationStyle");
  desktopSettings.connect("confirmQuit", (value) => value, () => desktopSettings.get("confirmQuit"));
  await desktopSettings.applyStored("confirmQuit");

  desktopSettings.connect("login", login.write, login.read);
  desktopSettings.connect("tray", async (value) => {
    const effective = tray.setVisible(value);
    await desktopSettings.applyStored("closeBehavior");
    return effective;
  }, tray.visible);
  desktopSettings.connect("closeBehavior", (value) => value === "tray" && !tray.visible() ? "quit" : value, () => tray.visible() ? desktopSettings.get("closeBehavior") : "quit");

  desktopSettings.connect("alwaysOnTop", topmost.apply, topmost.read);
  desktopSettings.connect("sizeLocked", sizeLock.apply, sizeLock.read);
  desktopSettings.connect("defaultSize", (value) => current && !current.isDestroyed() ? geometry.resize(current, value) : null, () => {
    if (!current || current.isDestroyed()) return null;

    const { width, height } = current.getNormalBounds();
    return { width, height };
  });
  await desktopSettings.applyStored("tray");
  if (!tray.visible()) await desktopSettings.applyStored("closeBehavior");

  try {
    const loginEffective = login.reconcile(desktopSettings.get("login"));
    if (loginEffective === null && !desktopSettings.get("login")) desktopSettings.recordEffective("login", false);
    else desktopSettings.recordEffective("login", loginEffective, loginEffective === desktopSettings.get("login") ? undefined : "error.desktop.login");
  } catch (error) {
    desktopSettings.recordEffective("login", null, error instanceof ApplicationFailure ? error.error.id : "error.desktop.login", undefined, failureDetailOf(error));
  }

  if (!tray.visible() && !application.snapshot().appearance.showTaskbar) {
    const { appearance, appearanceRevision } = application.snapshot();
    application.setAppearance({
      expectedRevision: appearanceRevision,
      value: { ...appearance, showTaskbar: true }
    });
    await setDockVisibility(true);
  }

  application.desktopChanged();
  const beforeQuit = () => {
    if (!licence?.pending() && !quitting && geometryObserved && current && !current.isDestroyed()) {
      try {
        geometry.save(current);
      } catch (error) {
        application.log({ id: "error.storage.settings" }, "error", diagnosticOf(error));
        console.error(translate(application.snapshot().appearance.language, { id: "error.storage.settings" }), error);
      }
    }

    quitting = true;
  };

  screen.on("display-added", updateDisplays);
  screen.on("display-removed", updateDisplays);
  screen.on("display-metrics-changed", updateDisplays);

  app.on("before-quit", beforeQuit);

  app.once("will-quit", (event) => {
    if (restartDevelopment) event.preventDefault();

    screen.removeListener("display-added", updateDisplays);
    screen.removeListener("display-removed", updateDisplays);
    screen.removeListener("display-metrics-changed", updateDisplays);
    app.removeListener("before-quit", beforeQuit);
    app.removeListener("activate", revealWindow);
    app.removeListener("second-instance", revealWindow);
    unsubscribeMenu();

    try {
      application.disposeGlobalShortcut();
    } catch (error) {
      onFailure(error);
    }

    tray.dispose();
    if (startupSplash && !startupSplash.window.isDestroyed()) startupSplash.window.destroy();
    if (current && !current.isDestroyed()) current.destroy();

    if (restartDevelopment) setImmediate(() => app.exit(DEVELOPMENT_RESTART.exitCode));
  });

  async function confirmLicence() {
    if (!licence?.pending()) return true;
    const confirmation = activeConfirmation;
    if (!confirmation) throw unavailableConfirmation();

    const language = await confirmation.confirmLicence(licence.document, licence.path);
    if (quitting) return false;
    if (confirmation !== activeConfirmation) throw unavailableConfirmation();

    if (language === null) {
      application.log({ id: "log.licence.declined" });
      app.quit();
      return false;
    }

    licence.accept(language);
    application.log({ id: "log.licence.accepted" });
    return true;
  }

  const requiresLicence = licence?.pending() ?? false;
  if (!requiresLicence) application.connectGlobalShortcut(revealWindow);

  desktopReadyToOpen = true;
  try {
    await reveal(requiresLicence);
    if (quitting || !await confirmLicence()) return false;
    if (requiresLicence) application.connectGlobalShortcut(revealWindow);
  } finally {
    initialPresentation.notify();
  }

  if (!quitting) {
    app.on("activate", revealWindow);
    registerWindowReveal?.(revealWindow);
  }

  return !quitting;
}
