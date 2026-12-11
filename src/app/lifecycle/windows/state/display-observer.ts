/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { BrowserWindow, Screen } from "electron";
import type { Application } from "../../../startup/composition";
import type { createWindowGeometry } from "./geometry";
import { failureDiagnostic } from "../../../../config/shared/messages/catalog";
import { failureDetailOf } from "../../../../config/shared/messages/failure";

export function createDisplayObserver(screen: Screen, application: Application, geometry: ReturnType<typeof createWindowGeometry>, lockedWindow: () => BrowserWindow | null) {
  function update() {
    application.setDisplays(geometry.displays());
    const window = lockedWindow();
    if (window && !window.isDestroyed()) {
      try {
        geometry.recover(window);
      } catch (error) {
        application.log({ id: "log.window.geometry.recovery.failed" }, "warning", failureDiagnostic(application.snapshot().appearance.language, { id: "error.desktop.apply" }, failureDetailOf(error)));
      }
    }
  }

  return {
    update,
    connect() {
      screen.on("display-added", update);
      screen.on("display-removed", update);
      screen.on("display-metrics-changed", update);
    },
    dispose() {
      screen.removeListener("display-added", update);
      screen.removeListener("display-removed", update);
      screen.removeListener("display-metrics-changed", update);
    }
  };
}
