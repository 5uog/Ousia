/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { app, dialog } from "electron";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { PRODUCT } from "../../config/app/paths";
import { DEFAULT_APPEARANCE } from "../../config/settings/defaults";
import { translate } from "../../config/shared/messages/catalog";
import { ApplicationFailure, diagnosticOf } from "../../config/shared/messages/failure";
import { createApplication } from "./composition";
import { startDesktop } from "../lifecycle/desktop";

app.setName(PRODUCT.name);
const userData = join(app.getPath("appData"), PRODUCT.userDataDirectory);
mkdirSync(userData, { recursive: true });
app.setPath("userData", userData);
if (process.platform === "win32") app.setAppUserModelId(PRODUCT.appId);
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("window-all-closed", () => {});
  const application = createApplication(app.getVersion(), { ...DEFAULT_APPEARANCE, language: app.getLocale().startsWith("ja") ? "ja" : DEFAULT_APPEARANCE.language });
  app.on("child-process-gone", (_event, details) => {
    if (details.type === "GPU" && details.reason !== "clean-exit") application.log({ id: "log.chromium.gpu.failed" }, "warning", JSON.stringify(details));
  });
  void app.whenReady().then(() => {
    application.log({ id: "log.started" });
    startDesktop(application);
  }).catch((error: unknown) => {
    const message = error instanceof ApplicationFailure ? error.error : { id: "error.request.failed" } as const;
    application.log(message, "error", diagnosticOf(error));
    console.error(diagnosticOf(error));
    dialog.showErrorBox(PRODUCT.name, translate(application.snapshot().appearance.language, message));
    app.exit(1);
  });
}
