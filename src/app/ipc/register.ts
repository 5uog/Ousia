/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { dialog, ipcMain } from "electron";
import type { BrowserWindow, IpcMainInvokeEvent } from "electron";
import { CONTRACT_VERSION, IPC } from "../../config/ipc/channels";
import type { ChangeEvent, Input, Operation, Output, Result } from "../../config/ipc/contract";
import { isRequest } from "../../config/ipc/validation";
import { exactRecord } from "../../config/shared/validation";
import { ApplicationFailure, diagnosticOf } from "../../config/shared/messages/failure";
import type { Message, ErrorId } from "../../config/shared/messages/types";
import type { Jobs } from "../../jobs/entry";
import type { Storage } from "../../storage/entry";
import type { Application } from "../startup/composition";
import { trustedSender } from "./sender";
import { exportLogs } from "./log-export";
import { readBuildInfo, copyBuildInfo } from "./build-info";
import { createIconTransfer } from "./icon-transfer";

function failure(error: Message<ErrorId>): Result<never> {
  return { version: CONTRACT_VERSION, ok: false, error };
}

export function registerIpc(window: BrowserWindow, url: string, application: Application, quit: () => void, restart: () => void, notifyReady: () => void, storage: Storage, jobs: Jobs) {
  const registered: string[] = [];
  const iconTransfer = createIconTransfer(application.iconPreview);

  function bind<K extends Operation>(operation: K, handler: (value: Input[K]) => Output[K] | Promise<Output[K]>) {
    const channel = IPC[operation];
    ipcMain.handle(channel, async (event: IpcMainInvokeEvent, ...args: unknown[]): Promise<Result<Output[K]>> => {
      if (!trustedSender(window, url, event)) {
        application.log({ id: "log.ipc.denied" }, "warning", undefined, "ipc");
        return failure({ id: "error.ipc.denied" });
      }

      const request = args[0];
      if (args.length === 1 && exactRecord(request, ["version", "input"]) && request.version !== CONTRACT_VERSION) {
        application.log({ id: "log.ipc.invalid" }, "warning", undefined, "ipc");
        return failure({ id: "error.ipc.version" });
      }

      if (args.length !== 1 || !isRequest(operation, request)) {
        application.log({ id: "log.ipc.invalid" }, "warning", undefined, "ipc");
        return failure({ id: "error.invalid.request" });
      }

      try {
        return { version: CONTRACT_VERSION, ok: true, value: await handler(request.input) };
      } catch (error) {
        application.log({ id: "log.request.failed" }, "error", diagnosticOf(error), "ipc");
        return failure(error instanceof ApplicationFailure ? error.error : { id: "error.request.failed" });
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
    const destination = selected.filePaths[0];
    return selected.canceled || !destination ? storage.fileRoot() : storage.relocate(destination);
  });

  bind("clearCache", async () => {
    const browserSession = window.webContents.session;
    await browserSession.clearCache();
    application.log({ id: "log.debug.cache.http" });
    await browserSession.clearCodeCaches({});
    application.log({ id: "log.debug.cache.code" });
    return true;
  });
  bind("buildInfo", readBuildInfo);
  bind("copyBuildInfo", async () => {
    const copied = await copyBuildInfo(application.snapshot().appearance.language);
    if (copied) application.log({ id: "log.debug.info.copied" });
    return copied;
  });
  bind("snapshot", () => application.snapshot());
  bind("ready", () => {
    notifyReady();
    return true;
  });
  bind("appearance", application.setAppearance);
  bind("applicationIcon", (command) => application.setApplicationIcon(iconTransfer.resolve(command)));
  bind("iconPreview", iconTransfer.describe);
  bind("iconUpload", iconTransfer.upload);
  bind("iconRead", iconTransfer.read);
  bind("navigate", application.navigate);
  bind("exportLogs", () => exportLogs(window, application));
  bind("reportClientFailure", () => {
    application.log({ id: "log.request.failed" }, "error", undefined, "renderer");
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
    unsubscribe();
    iconTransfer.cancel();
    for (const channel of registered) ipcMain.removeHandler(channel);
  };
}
