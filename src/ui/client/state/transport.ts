/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { diagnosticOf, safeDiagnostic } from "../../../config/shared/messages/failure";

import { DIAGNOSTIC_LIMIT } from "../../../config/event-stream/logging";

import type { SoundFailure } from "../../../config/settings/notifications/sound";
import { BRIDGE_KEY } from "../../../constants/ipc";
import type { RendererOperation } from "../../../config/ipc/operations/renderer-operation";
import type { DesktopApi, IconClientFailure } from "../../../config/ipc/schemas/contract";

declare global {
  interface Window {
    [BRIDGE_KEY]: DesktopApi;
  }
}
export const desktop = window[BRIDGE_KEY];

export function reportSoundFailure(failure: SoundFailure) {
  void desktop.reportSoundFailure(failure).catch(() => {});
}

export function reportIconFailure(error: IconClientFailure, reason?: unknown) {
  const detail = reason === undefined ? "" : safeDiagnostic(diagnosticOf(reason)).slice(0, DIAGNOSTIC_LIMIT);
  void desktop.reportClientFailure(detail ? { error, detail } : error).catch(() => {});
}

export function reportClientFailure(reason?: unknown) {
  const detail = reason === undefined ? "" : safeDiagnostic(diagnosticOf(reason)).slice(0, DIAGNOSTIC_LIMIT);
  void desktop.reportClientFailure(detail ? { error: null, detail } : null).catch(() => {});
}

export function reportRendererOperation(action: RendererOperation) {
  void desktop.reportRendererOperation(action).catch(reportClientFailure);
}
