/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { dialog, ipcMain, nativeImage, shell } from "electron";
import type { Language } from "../../config/settings/appearance/appearance";
import type { SplashImageField } from "../../config/settings/splash/splash";
import type { BrowserWindow, IpcMainInvokeEvent } from "electron";
import { KEEP_THEME_BACKGROUND } from "../../config/settings/theme/theme-background";
import { GIF_MIME } from "../../config/settings/image/application-icon";
import { CONTRACT_VERSION, IPC } from "../../config/ipc/channels";
import type { ChangeEvent, SoundEvent, ConfirmationEvent, Input, Operation, Output, Result } from "../../config/ipc/contract";
import { isRequest } from "../../config/ipc/validation";
import { isConfirmationStyle } from "../../config/app/desktop/dialog";
import type { ConfirmationAction } from "../../config/app/desktop/dialog";
import { confirmationContent, createConfirmationBroker, licenceConfirmation, showNativeConfirmation, showNativeLicenceConfirmation, unavailableConfirmation } from "./services/dialogs/confirmation";
import { SETTING_OPERATION_LABELS } from "../../config/ipc/operations/operation-labels";
import { RENDERER_OPERATIONS } from "../../config/ipc/operations/renderer-operation";
import { failureDiagnostic, translate } from "../../config/shared/messages/catalog";
import { exactRecord, isNonnegativeInteger, isRecord } from "../../config/shared/validation";
import { ApplicationFailure, failureDetailOf } from "../../config/shared/messages/failure";
import type { Message, ErrorId } from "../../config/shared/messages/types";
import { desktopLogSubject } from "../../config/settings/desktop/desktop-label";
import type { Jobs } from "../../jobs/entry";
import { restoreBackup } from "../../storage/entry";
import type { Storage } from "../../storage/entry";
import type { Application } from "../startup/composition";
import { trustedSender } from "./sender";
import { exportLogs } from "./services/dialogs/log-export";
import { createBuildInfo } from "./services/build-info";
import type { Runtime } from "../../runtime/entry";
import { createIconTransfer } from "./services/images/icon-transfer";
import { createBinaryUpload, readBinaryChunk } from "./services/images/binary-transfer";
import { validateBackground } from "./services/images/validation";
import { createThemeTransfer } from "./services/theme/transfer";

function failure(error: Message<ErrorId>): Result<never> {
  return { version: CONTRACT_VERSION, ok: false, error };
}

export function registerIpc(window: BrowserWindow, url: string, application: Application, quit: () => void, restart: (allowUpdate?: boolean) => void, notifyReady: () => void, storage: Storage, jobs: Jobs, runtime: Runtime, resetDesktop: () => (() => void) | null, observeTitleBar: (visible: boolean) => void = () => undefined) {
  const registered: string[] = [];
  let resetPending = false;
  let disposed = false;
  let rendererReady = false;
  let rendererGeneration = 0;
  const contents = window.webContents;
  const confirmationParent = () => !window.isDestroyed() && window.isVisible() && !window.isMinimized() ? window : null;
  const confirmation = createConfirmationBroker({
    style: () => {
      const value = application.snapshot().desktopSettings.confirmationStyle.record.value;
      if (!isConfirmationStyle(value)) throw unavailableConfirmation();

      return value;
    },
    native: (content) => showNativeConfirmation(dialog, confirmationParent(), content),
    send: (value) => {
      if (!rendererReady || disposed || window.isDestroyed() || window.webContents.isDestroyed() || window.webContents.isCrashed() || window.webContents.getURL() !== url) throw unavailableConfirmation();

      const event: ConfirmationEvent = { version: CONTRACT_VERSION, value };
      window.webContents.send(IPC.confirmationRequested, event);
    }
  });

  function confirm(action: ConfirmationAction, detail?: string) {
    return confirmation.request(confirmationContent(application.snapshot().appearance.language, action, detail));
  }

  function confirmLicence(document: (language: Language) => string, path: (language: Language) => string) {
    const language = application.snapshot().appearance.language;
    return confirmation.requestLicence(licenceConfirmation(language, document), (current) => showNativeLicenceConfirmation(dialog, confirmationParent, language, async (selected) => {
      const error = await shell.openPath(path(selected));
      if (error) throw new ApplicationFailure({ id: "error.licence.document" }, error);
    }, current));
  }

  const initial = application.snapshot();
  let appearanceRevision = initial.appearanceRevision;
  let iconRevision = initial.applicationIcon.customRevision;
  const iconTransfer = createIconTransfer(application.iconPreview, () => iconRevision);
  const splashImageUpload = createBinaryUpload<SplashImageField>(() => appearanceRevision);
  const backgroundUpload = createBinaryUpload<"themeBackground">(() => appearanceRevision);
  const splashDownloads = new Map<import("../../config/settings/splash/splash").SplashImageField, {
    id: string;
    data: ArrayBuffer
  }>();
  let backgroundDownload: {
    id: string;
    data: ArrayBuffer
  } | null = null;
  const buildInfo = createBuildInfo(runtime.identity);

  function clearTransfers() {
    iconTransfer.cancel();
    splashImageUpload.cancel();
    splashDownloads.clear();
    backgroundUpload.cancel();
    backgroundDownload = null;
  }

  function rendererUnavailable() {
    rendererGeneration++;
    rendererReady = false;
    confirmation.invalidate();

    clearTransfers();
    application.clearShortcutObservation();
    application.clearSearchObservation();
    application.clearRegionalObservation();
  }

  contents.on("render-process-gone", rendererUnavailable);
  contents.on("destroyed", rendererUnavailable);
  contents.on("did-navigate", rendererUnavailable);

  function currentRendererRequest(generation: number): boolean {
    return generation === rendererGeneration && !disposed && !window.isDestroyed();
  }

  function rejectTransfer(operation: Operation, request: unknown) {
    if (!isRecord(request) || !isRecord(request.input)) return;

    const input = request.input;
    const reference = operation === "applicationIcon" ? input.animation : operation === "splashImageSave" || operation === "themeBackgroundSave" ? input.data : input;
    if (!isRecord(reference) || !isNonnegativeInteger(reference.transferId)) return;

    if (operation === "applicationIcon" || operation === "iconUpload") iconTransfer.cancel(reference.transferId);
    else if (operation === "splashImageSave" || operation === "splashImageUpload") splashImageUpload.cancel(reference.transferId);
    else if (operation === "themeBackgroundSave" || operation === "themeBackgroundUpload") backgroundUpload.cancel(reference.transferId);
  }

  function isSoundSaveOperation(operation: Operation, request: unknown) {
    if (operation === "splashImageSave" || operation === "themeBackgroundSave" || operation === "updateRestoreBackup" || operation === "themeImport") return true;
    if (operation === "applicationIcon" && isRequest("applicationIcon", request)) return request.input.action === "save";
    if (operation === "themePreset" && isRequest("themePreset", request)) return request.input.action === "save" || request.input.action === "duplicate";

    return false;
  }

  function bind<K extends Operation>(operation: K, handler: (value: Input[K]) => Output[K] | Promise<Output[K]>) {
    const channel = IPC[operation];
    ipcMain.handle(channel, async (event: IpcMainInvokeEvent, ...args: unknown[]): Promise<Result<Output[K]>> => {
      if (!trustedSender(window, url, event)) {
        application.log({ id: "log.ipc.denied" }, "warning", translate(application.snapshot().appearance.language, { id: "error.ipc.denied" }), "ipc");
        return failure({ id: "error.ipc.denied" });
      }

      const request = args[0];
      if (args.length === 1 && exactRecord(request, ["version", "input"]) && request.version !== CONTRACT_VERSION) {
        rejectTransfer(operation, request);
        application.log({ id: "log.ipc.invalid" }, "warning", translate(application.snapshot().appearance.language, { id: "error.ipc.version" }), "ipc");
        return failure({ id: "error.ipc.version" });
      }

      if (args.length !== 1 || !isRequest(operation, request)) {
        rejectTransfer(operation, request);
        application.log({ id: "log.ipc.invalid" }, "warning", translate(application.snapshot().appearance.language, { id: "error.invalid.request" }), "ipc");
        return failure({ id: "error.invalid.request" });
      }

      if (application.snapshot().licenceRequired && operation !== "snapshot" && operation !== "ready" && operation !== "confirmationResponse") {
        return failure({ id: "error.licence.required" });
      }

      if (resetPending && operation !== "confirmationResponse") {
        application.log({ id: "log.ipc.rejected" }, "warning", translate(application.snapshot().appearance.language, { id: "error.debug.reset.pending" }), "ipc");
        return failure({ id: "error.debug.reset.pending" });
      }

      try {
        return { version: CONTRACT_VERSION, ok: true, value: await handler(request.input) };
      } catch (error) {
        rejectTransfer(operation, request);

        const message = error instanceof ApplicationFailure ? error.error : { id: "error.request.failed" } as const;
        const label = SETTING_OPERATION_LABELS[operation];
        const diagnostic = failureDiagnostic(application.snapshot().appearance.language, message, failureDetailOf(error));

        if (operation === "desktopSetting" && isRequest("desktopSetting", request)) application.log({
          id: "log.desktop.change.failed",
          params: { setting: desktopLogSubject(request.input.key) }
        }, "error", diagnostic, "ipc");
        else if (label) application.log({
          id: "log.settings.operation.failed",
          params: {
            operation: { id: label }
          }
        }, "error", diagnostic, "ipc");
        else application.log(message, "error", failureDetailOf(error), "ipc");

        if (isSoundSaveOperation(operation, request)) application.playSound("error");

        return failure(message);
      }
    });
    registered.push(channel);
  }

  bind("globalShortcutChange", application.changeGlobalShortcut);
  bind("badgeChange", application.changeBadge);
  bind("notificationChange", application.changeNotifications);
  bind("soundChange", application.changeSound);
  bind("soundFailure", ({ id, detail }) => {
    application.log({ id: "log.notifications.sound.failed" }, "warning", `${id}\n${detail}`, "renderer");
    return true;
  });
  bind("regionalChange", application.changeRegional);
  bind("regionalObserved", application.observeRegional);
  bind("searchChange", application.changeSearch);
  bind("searchHistory", application.changeSearchHistory);
  bind("searchObserved", application.observeSearch);
  bind("shortcutChange", application.changeShortcut);
  bind("shortcutObserved", application.observeShortcuts);

  bind("updateShowNotes", application.showReleaseNotes);
  bind("updateAcknowledgeNotes", application.acknowledgeReleaseNotes);
  bind("updateCancelDownload", application.cancelUpdateDownload);
  bind("updateRevealDownload", application.revealUpdateDownload);
  bind("updateCancelApply", application.cancelUpdateApplication);
  bind("updateRestoreBackup", async () => {
    const generation = rendererGeneration;
    const accepted = await confirm("restoreUpdateBackup");
    if (!currentRendererRequest(generation)) return false;
    if (!accepted) {
      application.log({ id: "log.updates.restore.cancelled" });
      return false;
    }

    const selected = await dialog.showOpenDialog(window, {
      properties: ["openDirectory"]
    });
    if (!currentRendererRequest(generation) || resetPending) return false;
    if (selected.canceled || !selected.filePaths[0]) {
      application.log({ id: "log.updates.restore.cancelled" });
      return false;
    }

    const target = await dialog.showOpenDialog(window, {
      properties: ["openDirectory", "createDirectory"]
    });
    if (!currentRendererRequest(generation) || resetPending) return false;
    if (target.canceled || !target.filePaths[0]) {
      application.log({ id: "log.updates.restore.cancelled" });
      return false;
    }

    const restored = restoreBackup(selected.filePaths[0], target.filePaths[0]);
    application.log({ id: "log.updates.restore.created" });
    shell.showItemInFolder(restored);
    application.playSound("success");
    return true;
  });

  bind("updatePreferences", application.setUpdatePreferences);
  bind("updateCheck", application.checkUpdates);
  bind("updateOpenRelease", application.openUpdateRelease);

  bind("confirmationAction", (action) => confirm(action));
  bind("confirmationResponse", confirmation.respond);

  bind("jobList", jobs.list);
  bind("jobSubmit", jobs.submit);
  bind("jobResult", jobs.result);
  bind("jobRemove", async (id) => {
    const accepted = await confirm("removeJob");
    if (disposed || window.isDestroyed()) return false;
    if (!accepted) {
      application.log({ id: "log.job.remove.cancelled" });
      return false;
    }
    if (resetPending) throw new ApplicationFailure({ id: "error.debug.reset.pending" });

    const removed = jobs.remove(id);
    if (removed) application.log({ id: "log.job.removed" });
    return removed;
  });

  bind("storageRoot", storage.fileRoot);

  bind("relocateStorage", async () => {
    const generation = rendererGeneration;
    const selected = await dialog.showOpenDialog(window, {
      properties: ["openDirectory", "createDirectory"]
    });

    if (!currentRendererRequest(generation)) return storage.fileRoot();
    if (resetPending) throw new ApplicationFailure({ id: "error.debug.reset.pending" });

    const destination = selected.filePaths[0];
    if (selected.canceled || !destination) {
      application.log({ id: "log.storage.relocation.cancelled" });
      return storage.fileRoot();
    }

    const root = storage.relocate(destination);
    application.log({ id: "log.storage.relocated" });
    return root;
  });

  bind("clearCache", async () => {
    const browserSession = window.webContents.session;
    await browserSession.clearCache();
    application.log({ id: "log.debug.cache.http" });

    await browserSession.clearCodeCaches({});
    application.log({ id: "log.debug.cache.code" });
    return true;
  });

  bind("buildInfo", buildInfo.read);
  bind("copyBuildInfo", async () => {
    const copied = await buildInfo.copy(application.snapshot().appearance.language);
    if (copied) application.log({ id: "log.debug.info.copied" });
    return copied;
  });

  bind("resetLocalData", async () => {
    resetPending = true;
    clearTransfers();
    let committed = false;

    try {
      const accepted = await confirm("reset");
      if (disposed || window.isDestroyed()) return false;
      if (!accepted) {
        application.log({ id: "log.debug.reset.cancelled" });
        return false;
      }

      if (storage.jobs.active().length) throw new ApplicationFailure({ id: "error.debug.reset.active" });

      const restoreDesktop = resetDesktop();
      try {
        storage.reset();
      } catch (error) {
        restoreDesktop?.();
        throw error;
      }
      committed = true;

      try {
        application.log({ id: "log.debug.reset" }, "warning", translate(application.snapshot().appearance.language, { id: "ui.log.detail.reset.cleanup" }));
      } finally {
        setImmediate(restart);
      }

      return true;
    } finally {
      if (!committed) resetPending = false;
    }
  });

  bind("snapshot", () => application.snapshot());
  bind("ready", (observed) => {
    if (!application.snapshot().licenceRequired) application.confirmStartupNavigation(observed);
    rendererReady = true;
    notifyReady();
    return true;
  });

  bind("appearance", application.setAppearance);
  bind("appearanceApplied", application.confirmAppearance);
  bind("interfaceApplied", application.confirmInterface);
  bind("fontDiscoveryFailed", (error) => {
    application.log({ id: "log.interface.fontDiscovery.failed" }, "warning", translate(application.snapshot().appearance.language, { id: `diagnostic.interface.fontDiscovery.${error}` }), "renderer");
    return true;
  });

  const validateImage = (data: ArrayBuffer, dedicated = false) => validateBackground(nativeImage, data, dedicated);

  bind("splashImageUpload", splashImageUpload.upload);
  bind("splashImageSave", ({ expectedRevision, data, field }) => {
    const current = application.snapshot();
    if (expectedRevision !== current.appearanceRevision) {
      if (data) splashImageUpload.cancel(data.transferId);
      throw new ApplicationFailure({ id: "error.settings.conflict" });
    }

    let splashImage: string | null = null;
    let fixedFrame: number | undefined;
    if (data !== null) {
      const bytes = splashImageUpload.resolve(data, field);
      const dedicated = field === "splashImage";
      const source = validateImage(bytes, dedicated);

      splashImage = storage.appearance.commit(bytes, dedicated);
      if (dedicated && source.mime === GIF_MIME && splashImage !== current.appearance.splashImage) fixedFrame = source.frame + 1;
    } else splashImageUpload.cancel();

    const saved = application.setAppearance({
      expectedRevision,
      value: { ...current.appearance, [field]: splashImage, ...(field === "splashBackgroundImage" ? { splashBackgroundMode: splashImage === null ? "transparent" as const : "image" as const } : {}) }
    }, fixedFrame === undefined ? undefined : {
      id: "log.splash.gif.frame.saved",
      params: { frame: fixedFrame }
    });
    if (saved.appearanceRevision !== expectedRevision) application.playSound("success");

    return saved;
  });
  bind("splashImageRead", (field) => {
    splashDownloads.delete(field);
    const id = application.snapshot().appearance[field];
    if (id === null) return null;

    const data = storage.appearance.read(id);
    splashDownloads.set(field, { id, data });
    return { id, byteLength: data.byteLength };
  });
  bind("splashImageChunk", ({ field, id, offset }) => {
    const download = splashDownloads.get(field);
    if (!download || download.id !== id || application.snapshot().appearance[field] !== id) throw new ApplicationFailure({ id: "error.settings.conflict" });

    const chunk = readBinaryChunk(download.data, offset);
    if (offset + chunk.byteLength === download.data.byteLength) splashDownloads.delete(field);
    return chunk;
  });
  bind("themeBackgroundSave", ({ expectedRevision, data, backgroundMode, visuals }) => {
    const current = application.snapshot();
    if (expectedRevision !== current.appearanceRevision) {
      if (data !== null && data !== KEEP_THEME_BACKGROUND) backgroundUpload.cancel(data.transferId);
      throw new ApplicationFailure({ id: "error.settings.conflict" });
    }

    let backgroundImage = data === KEEP_THEME_BACKGROUND ? current.appearance.backgroundImage : null;
    if (data !== null && data !== KEEP_THEME_BACKGROUND) {
      const bytes = backgroundUpload.resolve(data, "themeBackground");
      validateImage(bytes);
      backgroundImage = storage.appearance.commit(bytes);
    } else backgroundUpload.cancel();

    const saved = application.setAppearance({
      expectedRevision,
      value: {
        ...current.appearance,
        backgroundImage,
        backgroundMode,
        visuals: { ...current.appearance.visuals, ...visuals }
      }
    });
    if (saved.appearanceRevision !== expectedRevision) application.playSound("success");

    return saved;
  });
  bind("themeBackgroundUpload", backgroundUpload.upload);
  bind("themeBackgroundRead", () => {
    const id = application.snapshot().appearance.backgroundImage;
    backgroundDownload = id === null ? null : { id, data: storage.appearance.read(id) };

    return backgroundDownload ? { id: backgroundDownload.id, byteLength: backgroundDownload.data.byteLength } : null;
  });
  bind("themeBackgroundChunk", ({ id, offset }) => {
    if (!backgroundDownload || backgroundDownload.id !== id || application.snapshot().appearance.backgroundImage !== id) throw new ApplicationFailure({ id: "error.settings.conflict" });

    const chunk = readBinaryChunk(backgroundDownload.data, offset);
    if (offset + chunk.byteLength === backgroundDownload.data.byteLength) backgroundDownload = null;
    return chunk;
  });

  bind("themePreset", (command) => {
    const saved = application.changeThemePreset(command);
    if ((command.action === "save" || command.action === "duplicate") && saved.appearanceRevision !== command.expectedRevision) application.playSound("success");

    return saved;
  });

  function currentThemeRequest(expectedRevision: number) {
    if (disposed || resetPending || window.isDestroyed()) throw new ApplicationFailure({ id: "error.settings.conflict" });

    const current = application.snapshot();
    if (current.appearanceRevision !== expectedRevision) throw new ApplicationFailure({ id: "error.settings.conflict" });
    return current;
  }

  const themeTransfer = createThemeTransfer(window, dialog, application, storage, currentThemeRequest, confirm, validateImage);
  bind("themeExport", themeTransfer.exportTheme);
  bind("themeImport", themeTransfer.importTheme);

  bind("desktopSetting", application.setDesktopSetting);
  bind("titleBarObserved", (visible) => {
    observeTitleBar(visible);
    return true;
  });

  bind("applicationIcon", (command) => {
    const previous = application.snapshot().applicationIcon.customRevision;
    const saved = application.setApplicationIcon(iconTransfer.resolve(command));
    if (command.action === "save" && saved.applicationIcon.customRevision !== previous) application.playSound("success");

    return saved;
  });
  bind("iconPreview", iconTransfer.describe);
  bind("iconUpload", iconTransfer.upload);
  bind("iconRead", iconTransfer.read);

  bind("navigate", application.navigate);
  bind("exportLogs", () => {
    const generation = rendererGeneration;
    return exportLogs(window, application, dialog, () => currentRendererRequest(generation) && !resetPending);
  });

  bind("reportRendererOperation", (action) => {
    application.log({ id: RENDERER_OPERATIONS[action] }, undefined, undefined, "renderer");
    return true;
  });
  bind("reportClientFailure", (error) => {
    if (error === "error.splash.background.invalid") application.log({ id: "log.splash.background.failed" }, "error", translate(application.snapshot().appearance.language, { id: error }), "renderer");
    else if (error === "error.splash.image.invalid") application.log({ id: "log.splash.image.failed" }, "error", translate(application.snapshot().appearance.language, { id: error }), "renderer");
    else if (error === "error.theme.background.invalid" || error === "error.theme.background.decode_failed" || error === "error.theme.background.source_too_large") application.log({ id: "log.theme.background.failed" }, "error", translate(application.snapshot().appearance.language, { id: error }), "renderer");
    else if (error) application.log({ id: "log.app.icon.failed" }, "error", translate(application.snapshot().appearance.language, { id: error }), "renderer");
    else application.log({ id: "log.request.failed" }, "error", undefined, "renderer");
    return true;
  });

  bind("quit", () => {
    setImmediate(quit);
    return true;
  });

  bind("restart", async () => {
    const accepted = await confirm("restart");
    if (disposed || window.isDestroyed()) return false;
    if (!accepted) {
      application.log({ id: "log.app.restart.cancelled" });
      return false;
    }
    if (resetPending) throw new ApplicationFailure({ id: "error.debug.reset.pending" });

    application.log({ id: "log.app.restart" });
    setImmediate(() => restart(true));
    return true;
  });

  const unsubscribeSound = application.subscribeSound((value) => {
    if (!rendererReady || disposed || window.isDestroyed() || contents.isDestroyed() || contents.isCrashed() || contents.getURL() !== url) return;

    const event: SoundEvent = { version: CONTRACT_VERSION, value };
    contents.send(IPC.soundPlayback, event);
  });

  const unsubscribe = application.subscribe((value) => {
    appearanceRevision = value.appearanceRevision;
    iconRevision = value.applicationIcon.customRevision;

    iconTransfer.invalidate();
    splashImageUpload.invalidate();
    backgroundUpload.invalidate();
    for (const [field, download] of splashDownloads) if (value.appearance[field] !== download.id) splashDownloads.delete(field);
    if (backgroundDownload && value.appearance.backgroundImage !== backgroundDownload.id) backgroundDownload = null;

    if (window.isDestroyed() || window.webContents.isDestroyed() || window.webContents.isCrashed() || window.webContents.getURL() !== url) return;

    const event: ChangeEvent = { version: CONTRACT_VERSION, value };
    window.webContents.send(IPC.changed, event);
  });

  function dispose() {
    disposed = true;
    confirmation.dispose();
    if (!contents.isDestroyed()) {
      contents.removeListener("render-process-gone", rendererUnavailable);
      contents.removeListener("destroyed", rendererUnavailable);
      contents.removeListener("did-navigate", rendererUnavailable);
    }

    unsubscribeSound();
    unsubscribe();
    clearTransfers();
    application.clearShortcutObservation();
    application.clearSearchObservation();
    application.clearRegionalObservation();

    for (const channel of registered) ipcMain.removeHandler(channel);
  }

  return { dispose, confirm, confirmLicence, presentingConfirmation: confirmation.presenting };
}
