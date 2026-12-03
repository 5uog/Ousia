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

let language = DEFAULT_APPEARANCE.language;
let application: ReturnType<typeof createApplication> | undefined;

function fail(error: unknown) {
  const message = error instanceof ApplicationFailure ? error.error : { id: "error.request.failed" } as const;
  const diagnostic = diagnosticOf(error);
  console.error(diagnostic);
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
  app.setName(PRODUCT.name);
  const userData = join(app.getPath("appData"), PRODUCT.userDataDirectory);
  mkdirSync(userData, { recursive: true });
  app.setPath("userData", userData);
  if (process.platform === "win32") app.setAppUserModelId(PRODUCT.appId);
  if (!app.requestSingleInstanceLock()) {
    app.exit(0);
    return;
  }
  app.on("window-all-closed", () => {});
  app.on("child-process-gone", (_event, details) => {
    if (details.type !== "GPU" || details.reason === "clean-exit") return;
    const message = { id: "log.chromium.gpu.failed" } as const;
    const diagnostic = JSON.stringify(details);
    console.error(translate(application?.snapshot().appearance.language ?? language, message), diagnostic);
    application?.log(message, "warning", diagnostic);
  });
  await app.whenReady();
  language = app.getLocale().startsWith("ja") ? "ja" : DEFAULT_APPEARANCE.language;
  application = createApplication(app.getVersion(), { ...DEFAULT_APPEARANCE, language });
  application.log({ id: "log.started" });
  await startDesktop(application, fail);
}

void bootstrap().catch(fail);
