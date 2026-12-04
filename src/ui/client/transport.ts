/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { BRIDGE_KEY } from "../../config/ipc/channels";
import type { DesktopApi } from "../../config/ipc/contract";

declare global {
  interface Window {
    [BRIDGE_KEY]: DesktopApi;
  }
}
export const desktop = window[BRIDGE_KEY];

export function reportClientFailure() {
  void desktop.reportClientFailure().catch(() => {});
}
