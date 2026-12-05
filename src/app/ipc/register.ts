/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { dialog, ipcMain, nativeImage } from "electron";
import type { BrowserWindow, IpcMainInvokeEvent } from "electron";
import { themeImageDimensions } from "../../config/settings/theme-background";
import { CONTRACT_VERSION, IPC } from "../../config/ipc/channels";
import type { ChangeEvent, Input, Operation, Output, Result } from "../../config/ipc/contract";
import { isRequest } from "../../config/ipc/validation";
import { RENDERER_OPERATIONS } from "../../config/ipc/renderer-operation";
import { failureDiagnostic, translate } from "../../config/shared/messages/catalog";
import { exactRecord } from "../../config/shared/validation";
import { ApplicationFailure, diagnosticOf, failureDetailOf } from "../../config/shared/messages/failure";
import type { Message, ErrorId } from "../../config/shared/messages/types";
import { desktopLogSubject } from "../../config/settings/desktop-label";
import type { Jobs } from "../../jobs/entry";
import type { Storage } from "../../storage/entry";
import type { Application } from "../startup/composition";
import { trustedSender } from "./sender";
import { exportLogs } from "./log-export";
import { createBuildInfo } from "./build-info";
import type { Runtime } from "../../runtime/entry";
import { createIconTransfer } from "./icon-transfer";

const RESET_DIALOG = Object.freeze({ cancel: 0, confirm: 1 });
const SETTING_OPERATION_LABELS: Readonly<Partial<Record<Operation, Message<"log.settings.operation.failed">["params"]["operation"]["id"]>>> = Object.freeze({
  appearance: "ui.log.operation.appearance",
  appearanceApplied: "ui.log.operation.appearance",
  themeBackgroundSave: "ui.log.operation.themeBackground",
  themeBackgroundRead: "ui.log.operation.themeBackgroundRead",
  themePreset: "ui.log.operation.themePreset",
  applicationIcon: "ui.log.operation.icon",
  iconPreview: "ui.log.operation.iconPreview",
  iconUpload: "ui.log.operation.iconUpload",
  iconRead: "ui.log.operation.iconRead",

  navigate: "ui.log.operation.navigate",
  restart: "ui.log.operation.restart",
  quit: "ui.log.value.quit",
  reportRendererOperation: "ui.log.operation.report",

  storageRoot: "ui.log.operation.storageRoot",
  relocateStorage: "ui.log.operation.relocate",
  clearCache: "ui.log.operation.cache",
  buildInfo: "ui.log.operation.buildInfo",
  copyBuildInfo: "ui.log.operation.copy",
  resetLocalData: "ui.log.operation.reset"
});

function failure(error: Message<ErrorId>): Result<never> {
  return { version: CONTRACT_VERSION, ok: false, error };
}

export function registerIpc(window: BrowserWindow, url: string, application: Application, quit: () => void, restart: () => void, notifyReady: () => void, storage: Storage, jobs: Jobs, runtime: Runtime, resetDesktop: () => (() => void) | null, observeTitleBar: (visible: boolean) => void = () => undefined) {
  const registered: string[] = [];
  let resetPending = false;
  let disposed = false;
  const iconTransfer = createIconTransfer(application.iconPreview);
  const buildInfo = createBuildInfo(runtime.identity);

  function bind<K extends Operation>(operation: K, handler: (value: Input[K]) => Output[K] | Promise<Output[K]>) {
    const channel = IPC[operation];
    ipcMain.handle(channel, async (event: IpcMainInvokeEvent, ...args: unknown[]): Promise<Result<Output[K]>> => {
      if (!trustedSender(window, url, event)) {
        application.log({ id: "log.ipc.denied" }, "warning", translate(application.snapshot().appearance.language, { id: "error.ipc.denied" }), "ipc");
        return failure({ id: "error.ipc.denied" });
      }

      const request = args[0];
      if (args.length === 1 && exactRecord(request, ["version", "input"]) && request.version !== CONTRACT_VERSION) {
        application.log({ id: "log.ipc.invalid" }, "warning", translate(application.snapshot().appearance.language, { id: "error.ipc.version" }), "ipc");
        return failure({ id: "error.ipc.version" });
      }

      if (args.length !== 1 || !isRequest(operation, request)) {
        application.log({ id: "log.ipc.invalid" }, "warning", translate(application.snapshot().appearance.language, { id: "error.invalid.request" }), "ipc");
        return failure({ id: "error.invalid.request" });
      }

      if (resetPending) {
        application.log({ id: "log.ipc.rejected" }, "warning", translate(application.snapshot().appearance.language, { id: "error.debug.reset.pending" }), "ipc");
        return failure({ id: "error.debug.reset.pending" });
      }

      try {
        return { version: CONTRACT_VERSION, ok: true, value: await handler(request.input) };
      } catch (error) {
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
        else application.log(message, "error", diagnosticOf(error), "ipc");

        return failure(message);
      }
    });
    registered.push(channel);
  }

  bind("jobList", jobs.list);
  bind("jobSubmit", jobs.submit);
  bind("jobResult", jobs.result);
  bind("jobRemove", jobs.remove);
  bind("storageRoot", storage.fileRoot);

  bind("relocateStorage", async () => {
    const selected = await dialog.showOpenDialog(window, {
      properties: ["openDirectory", "createDirectory"]
    });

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
    let committed = false;

    try {
      const language = application.snapshot().appearance.language;
      const selected = await dialog.showMessageBox(window, {
        type: "warning",
        title: translate(language, { id: "ui.debug.reset" }),
        message: translate(language, { id: "ui.debug.reset.confirm" }),
        detail: translate(language, { id: "ui.debug.reset.detail" }),
        buttons: [translate(language, { id: "ui.cancel" }), translate(language, { id: "ui.debug.reset" })],
        defaultId: RESET_DIALOG.cancel,
        cancelId: RESET_DIALOG.cancel,
        noLink: true
      });
      if (disposed || window.isDestroyed()) return false;
      if (selected.response !== RESET_DIALOG.confirm) {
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
  bind("ready", () => {
    notifyReady();
    return true;
  });
  bind("appearance", application.setAppearance);
  bind("appearanceApplied", application.confirmAppearance);
  bind("themeBackgroundSave", ({ expectedRevision, data }) => {
    const current = application.snapshot();
    if (expectedRevision !== current.appearanceRevision) throw new ApplicationFailure({ id: "error.settings.conflict" });

    let backgroundImage: string | null = null;
    if (data !== null) {
      const dimensions = themeImageDimensions(data);
      if (!dimensions) throw new ApplicationFailure({ id: "error.theme.background.invalid" });
      const image = nativeImage.createFromBuffer(Buffer.from(data));
      const size = image.getSize();
      if (image.isEmpty() || size.width !== dimensions.width || size.height !== dimensions.height) throw new ApplicationFailure({ id: "error.theme.background.invalid" });

      backgroundImage = storage.appearance.commit(data);
    }

    return application.setAppearance({
      expectedRevision,
      value: { ...current.appearance, backgroundImage }
    });
  });
  bind("themeBackgroundRead", () => {
    const id = application.snapshot().appearance.backgroundImage;
    return id === null ? null : { id, data: storage.appearance.read(id) };
  });
  bind("themePreset", application.changeThemePreset);
  bind("desktopSetting", application.setDesktopSetting);
  bind("titleBarObserved", (visible) => {
    observeTitleBar(visible);
    return true;
  });
  bind("applicationIcon", (command) => application.setApplicationIcon(iconTransfer.resolve(command)));
  bind("iconPreview", iconTransfer.describe);
  bind("iconUpload", iconTransfer.upload);
  bind("iconRead", iconTransfer.read);
  bind("navigate", application.navigate);
  bind("exportLogs", () => exportLogs(window, application));
  bind("reportRendererOperation", (action) => {
    application.log({ id: RENDERER_OPERATIONS[action] }, undefined, undefined, "renderer");
    return true;
  });
  bind("reportClientFailure", (error) => {
    if (error === "error.theme.background.invalid") application.log({ id: "log.theme.background.failed" }, "error", translate(application.snapshot().appearance.language, { id: error }), "renderer");
    else if (error) application.log({ id: "log.app.icon.failed" }, "error", translate(application.snapshot().appearance.language, { id: error }), "renderer");
    else application.log({ id: "log.request.failed" }, "error", undefined, "renderer");
    return true;
  });
  bind("quit", () => {
    setImmediate(quit);
    return true;
  });

  bind("restart", () => {
    application.log({ id: "log.app.restart" });
    setImmediate(restart);
    return true;
  });

  const unsubscribe = application.subscribe((value) => {
    if (window.isDestroyed() || window.webContents.isDestroyed() || window.webContents.isCrashed() || window.webContents.getURL() !== url) return;

    const event: ChangeEvent = { version: CONTRACT_VERSION, value };
    window.webContents.send(IPC.changed, event);
  });

  return () => {
    disposed = true;
    unsubscribe();
    iconTransfer.cancel();

    for (const channel of registered) ipcMain.removeHandler(channel);
  };
}
