/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { SoundFailure } from "../../../config/settings/notifications/sound";
import { BRIDGE_KEY } from "../../../config/ipc/channels";
import type { RendererOperation } from "../../../config/ipc/operations/renderer-operation";
import type { DesktopApi, IconClientFailure } from "../../../config/ipc/contract";

declare global {
  interface Window {
    [BRIDGE_KEY]: DesktopApi;
  }
}
export const desktop = window[BRIDGE_KEY];

export function reportSoundFailure(failure: SoundFailure) {
  void desktop.reportSoundFailure(failure).catch(() => {});
}

export function reportIconFailure(error: IconClientFailure) {
  void desktop.reportClientFailure(error).catch(() => {});
}

export function reportClientFailure() {
  void desktop.reportClientFailure().catch(() => {});
}

export function reportRendererOperation(action: RendererOperation) {
  void desktop.reportRendererOperation(action).catch(reportClientFailure);
}
