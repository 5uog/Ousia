/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createSoundSettings } from "./settings/sound";
import { SOUND_JOB_KIND } from "../../config/settings/notifications/sound";
import { createBadgeSettings } from "./settings/badge";
import { createNotificationSettings } from "./settings/notifications";
import { createDesktopNotifications } from "../lifecycle/notifications/desktop";
import { createRegionalSettings } from "./settings/regional";
import { createSearchSettings } from "./settings/search";
import { app, dialog, globalShortcut, nativeTheme, Notification, powerMonitor, session, shell } from "electron";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PRODUCT } from "../../config/app/paths";
import { DESKTOP_PLATFORMS } from "../../config/app/desktop/platform";
import { configureCompositing } from "./compositing";
import { setDockVisibility } from "../lifecycle/windows/presentation/presence";
import { createJobs } from "../../jobs/entry";
import type { Jobs } from "../../jobs/entry";
import { createRuntime, runUpdateTool } from "../../runtime/entry";
import { WORKER } from "../../config/runtime/contract";
import { openStorage } from "../../storage/entry";
import { APPEARANCE_STORAGE } from "../../config/settings/appearance/appearance-definition";
import { THEME_CLOCK_INTERVAL } from "../../config/settings/theme/theme-schedule";
import { DEFAULT_APPEARANCE } from "../../config/settings/appearance/defaults";
import { terminalLanguage, TERMINAL_LANGUAGE_ENVIRONMENT } from "../../config/app/terminal";
import { failureDiagnostic, translate } from "../../config/shared/messages/catalog";
import { ApplicationFailure, diagnosticOf } from "../../config/shared/messages/failure";
import { nativeMotionScale } from "../lifecycle/windows/presentation/system-motion";
import { NAVIGATION_STATE_STORAGE } from "../../config/settings/desktop/navigation-state";
import { NOTIFICATION_DESTINATIONS } from "../../config/settings/notifications/desktop";
import { SETTING_KEYS } from "../../config/storage/paths";
import { createGlobalShortcut } from "./settings/global-shortcut";
import { createShortcuts } from "./settings/shortcuts";
import { createDesktopSettings } from "./settings/desktop-settings";
import { RELEASE_SOURCE, isDistributionSupported, releaseNotesPath } from "../../config/settings/updates/release";
import { createReleaseNotes } from "./updates/notes";
import { createUpdateInstaller } from "./updates/installation/installer";
import { createUpdateService } from "./updates/service";
import { createLicenceAcceptance, readInstallerReceipt } from "./licensing";
import { createApplication } from "./composition";
import { startDesktop } from "../lifecycle/windows/desktop";
import { defaultApplicationIcon, decodePng } from "../icons/native-image";
import { createWindowsShellIdentity } from "../icons/windows-shell";
import { showSplash } from "../lifecycle/windows/startup/splash";
import { createWindowGeometry } from "../lifecycle/windows/state/geometry";
import type { StartupSplash } from "../lifecycle/windows/startup/splash";

let language = DEFAULT_APPEARANCE.language;
let application: ReturnType<typeof createApplication> | undefined;

function fail(error: unknown) {
  const message = error instanceof ApplicationFailure ? error.error : { id: "error.request.failed" } as const;
  const diagnostic = diagnosticOf(error);
  console.error(translate(terminalLanguage(app.isPackaged ? undefined : process.env[TERMINAL_LANGUAGE_ENVIRONMENT], application?.snapshot().appearance.language ?? language), message), diagnostic);

  try {
    application?.log(message, "error", diagnostic);
  } finally {
    try {
      dialog.showErrorBox(PRODUCT.name, translate(application?.snapshot().appearance.language ?? language, message));
    } finally {
      app.exit(1);
    }
  }
}

async function bootstrap() {
  configureCompositing(app.commandLine, process.platform);
  app.setName(PRODUCT.name);

  const userData = join(app.getPath("appData"), PRODUCT.userDataDirectory);
  mkdirSync(userData, { recursive: true });
  app.setPath("userData", userData);
  if (process.platform === DESKTOP_PLATFORMS.windows) app.setAppUserModelId(PRODUCT.appId);

  if (!app.requestSingleInstanceLock()) {
    app.exit(0);
    return;
  }

  let startupRevealRequested = false;
  const requestStartupReveal = () => {
    startupRevealRequested = true;
  };
  app.on("second-instance", requestStartupReveal);
  app.on("window-all-closed", () => {});

  app.on("child-process-gone", (_event, details) => {
    if (details.type !== "GPU" || details.reason === "clean-exit") return;

    const message = { id: "log.chromium.gpu.failed" } as const;
    const diagnostic = JSON.stringify(details);
    console.error(translate(terminalLanguage(app.isPackaged ? undefined : process.env[TERMINAL_LANGUAGE_ENVIRONMENT], application?.snapshot().appearance.language ?? language), message), diagnostic);
    application?.log(message, "warning", diagnostic);
  });

  await app.whenReady();

  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);

  language = app.getLocale().startsWith("ja") ? "ja" : DEFAULT_APPEARANCE.language;
  const storage = openStorage(userData, { deferRecovery: true });

  const licence = (() => {
    try {
      return app.isPackaged ? createLicenceAcceptance(storage.settings, process.resourcesPath, app.getVersion(), () => readInstallerReceipt(userData, process.platform, process.env.SystemRoot, runUpdateTool)) : undefined;
    } catch (error) {
      storage.close();
      throw error;
    }
  })();

  const workerName = `${WORKER.executable}${process.platform === DESKTOP_PLATFORMS.windows ? ".exe" : ""}`;
  const runtime = createRuntime(join(app.isPackaged ? process.resourcesPath : join(__dirname, ".."), WORKER.directory, workerName));

  let jobs: Jobs | undefined;
  let shutdownStarted = false;
  let shutdownComplete = false;
  let shutdownFailure: unknown;
  let restartAfterUpdate = false;

  app.on("before-quit", (event) => {
    if (shutdownComplete) return;

    event.preventDefault();
    if (shutdownStarted) return;

    shutdownStarted = true;
    restartAfterUpdate = application?.snapshot().updates.application.phase === "applying";

    try {
      application?.beginUpdateShutdown(!licence?.pending() && storage.settings.read(SETTING_KEYS.resetPending) !== true);
    } catch (error) {
      shutdownFailure = error;
      application?.log({ id: "error.updates.apply" }, "error", diagnosticOf(error));
    }

    void (jobs ? jobs.close() : runtime.close()).catch((error: unknown) => {
      shutdownFailure = error;
      application?.log({ id: "error.runtime.process" }, "error", diagnosticOf(error), "native");
    }).finally(() => {
      shutdownComplete = true;
      app.quit();
    });
  });

  app.once("will-quit", () => {
    const applying = application?.snapshot().updates.application.phase === "applying";
    let launch: (() => void) | null = null;
    try {
      try {
        if (!licence?.pending() && storage.settings.read(SETTING_KEYS.resetPending) !== true) {
          if (application && desktopSettings.get("restorePage")) {
            const { page, settingsCategory: category } = application.snapshot();
            storage.settings.writeTyped(NAVIGATION_STATE_STORAGE, { page, category });
          } else if (application) storage.settings.writeTyped(NAVIGATION_STATE_STORAGE, null);
        }
      } catch (error) {
        shutdownFailure = error;
        application?.log({ id: "error.storage.settings" }, "error", diagnosticOf(error));
      } finally {
        try {
          if (applying) launch = application?.prepareUpdateRestart(shutdownFailure, restartAfterUpdate) ?? null;
        } finally {
          storage.close();
        }
      }
      if (applying) {
        if (launch) launch();
        else if (restartAfterUpdate) app.relaunch();
      }
    } catch (error) {
      application?.log({ id: "error.updates.apply" }, "error", diagnosticOf(error));
      if (applying) {
        if (restartAfterUpdate) app.relaunch();
      } else throw error;
    }
  });

  const desktopSettings = createDesktopSettings(storage.settings);
  const geometry = createWindowGeometry(storage.settings, desktopSettings);
  const appearance = storage.settings.readTyped(APPEARANCE_STORAGE, { ...DEFAULT_APPEARANCE, language });

  await setDockVisibility(appearance.showTaskbar);

  let splash: StartupSplash | undefined;
  try {
    if (appearance.showSplash && !desktopSettings.get("background")) {
      const png = storage.icons.selectedPng();
      const animation = png && appearance.playSplashGif ? storage.icons.load().preview?.animation ?? null : null;

      const { display } = geometry.initialOptions();
      splash = await showSplash(png ? decodePng(png) : defaultApplicationIcon(), appearance.splashMinimumSeconds, display.workArea, animation, nativeMotionScale(appearance.presentation), appearance.splashSize, appearance, storage.appearance.read);
      await splash.shown;
    }

    storage.recover();
    storage.appearance.save(appearance);

    const updates = createUpdateService({
      current: app.getVersion(),
      platform: process.platform,
      arch: process.arch,
      supported: app.isPackaged && isDistributionSupported(process.platform, process.arch),
      notes: createReleaseNotes(storage.settings, app.getVersion(), () => readFileSync(join(app.getAppPath(), releaseNotesPath(app.getVersion())), "utf8")),
      settings: storage.settings,
      request: fetch,
      openRelease: (url) => shell.openExternal(url),
      downloadRoot: () => join(userData, RELEASE_SOURCE.updateDirectory, RELEASE_SOURCE.updateCacheDirectory),
      legacyDownloadRoot: () => app.getPath("downloads"),
      backup: storage.backup,
      installer: createUpdateInstaller({
        current: app.getVersion(),
        platform: process.platform,
        arch: process.arch,
        executable: app.getPath("exe"),
        appImage: process.env[RELEASE_SOURCE.appImageEnvironment],
        root: join(userData, RELEASE_SOURCE.updateDirectory),
        publicKey: RELEASE_SOURCE.signaturePublicKey,
        acceptedLicence: () => licence?.acceptedIdentity(process.platform !== DESKTOP_PLATFORMS.mac) ?? null,
        runTool: runUpdateTool,
        systemRoot: process.env.SystemRoot,
        appRoot: app.getAppPath(),
        language: () => application?.snapshot().appearance.language ?? language,
        relaunch: (path, args = []) => app.relaunch({ execPath: path, args })
      }),
      revealDownload: async (path) => {
        const error = await shell.openPath(path);
        if (error) throw new ApplicationFailure({ id: "error.updates.download" }, error);
      },
      changed: () => application?.updatesChanged(),
      sound: (kind) => application?.playSound(kind),
      log: (message, level, diagnostic) => application?.log(message, level, diagnostic)
    });

    app.once("will-quit", () => {
      powerMonitor.removeListener("resume", updates.resume);
      updates.dispose();
    });

    const windowsShell = process.platform === DESKTOP_PLATFORMS.windows ? createWindowsShellIdentity(process.env.SystemRoot) : undefined;
    let notificationSupported = windowsShell !== undefined || Notification.isSupported();

    application = createApplication(app.getVersion(), appearance, storage.appearance.save, storage.icons.load(), storage.icons.save, desktopSettings, () => nativeTheme.shouldUseDarkColors, undefined, storage.appearance.gifSelection, storage.settings.readTyped(NAVIGATION_STATE_STORAGE), updates, createShortcuts(storage.settings), createGlobalShortcut(storage.settings, globalShortcut), createSearchSettings(storage.settings), createRegionalSettings(storage.settings), licence, createNotificationSettings(storage.settings, () => notificationSupported), createBadgeSettings(storage.settings), createSoundSettings(storage.settings));
    const currentApplication = application;

    const refreshTheme = () => currentApplication.refreshTheme();
    nativeTheme.on("updated", refreshTheme);
    refreshTheme();
    powerMonitor.on("resume", refreshTheme);
    const themeClock = setInterval(() => currentApplication.refreshScheduledTheme(), THEME_CLOCK_INTERVAL);
    app.once("will-quit", () => {
      nativeTheme.removeListener("updated", refreshTheme);
      powerMonitor.removeListener("resume", refreshTheme);
      clearInterval(themeClock);
    });

    let notificationReveal: (() => void) | undefined;
    const notifications = createDesktopNotifications(() => {
      const { notifications: preferences, appearance } = currentApplication.snapshot();

      return { preferences, language: appearance.language };
    }, (outcome) => {
      currentApplication.navigate(NOTIFICATION_DESTINATIONS[outcome]);
      notificationReveal?.();
    }, (detail) => currentApplication.log({ id: "log.notifications.delivery.failed" }, "warning", detail), () => {
      windowsShell?.prepare(currentApplication.applicationIconImage() ?? defaultApplicationIcon());
      notificationSupported = Notification.isSupported();

      return notificationSupported;
    }, (outcome) => currentApplication.playSound(SOUND_JOB_KIND[outcome]));
    app.once("will-quit", notifications.dispose);

    jobs = createJobs(storage, runtime, currentApplication.jobsChanged, (id, detail) => {
      const diagnostic = failureDiagnostic(currentApplication.snapshot().appearance.language, { id }, detail);
      currentApplication.log({ id: "log.job.failed" }, "error", diagnostic, "native");
    }, (message) => currentApplication.log(message), (id, outcome) => notifications.send(id, outcome));

    application.log({ id: "log.started" });

    app.removeListener("second-instance", requestStartupReveal);
    const started = await startDesktop(application, fail, storage, jobs, runtime, splash, desktopSettings, geometry, startupRevealRequested, licence, (reveal) => {
      notificationReveal = reveal;
    }, windowsShell);
    if (!started) return;

    powerMonitor.on("resume", updates.resume);
    jobs.start();
    updates.start();
  } finally {
    if (splash && !splash.window.isDestroyed()) splash.window.destroy();
  }
}

void bootstrap().catch(fail);
