/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ipcRenderer } from "electron";
import { CONTRACT_VERSION, IPC } from "../constants/ipc";
import type { ConfirmationRequest } from "../config/app/desktop/dialog";
import { isSoundPlayback } from "../config/settings/notifications/sound";
import type { SoundPlayback } from "../config/settings/notifications/sound";
import type { ChangeEvent, ConfirmationEvent, Snapshot, SoundEvent } from "../config/ipc/schemas/contract";

export function subscribe(listener: (value: Snapshot) => void): () => void {
  const handler = (_event: unknown, event: ChangeEvent) => {
    if (event.version === CONTRACT_VERSION) listener(event.value);
  };
  ipcRenderer.on(IPC.changed, handler);

  return () => {
    ipcRenderer.removeListener(IPC.changed, handler);
  };
}

export function subscribeConfirmation(listener: (value: ConfirmationRequest) => void): () => void {
  const handler = (_event: unknown, event: ConfirmationEvent) => {
    if (event.version === CONTRACT_VERSION) listener(event.value);
  };
  ipcRenderer.on(IPC.confirmationRequested, handler);

  return () => {
    ipcRenderer.removeListener(IPC.confirmationRequested, handler);
  };
}

export function subscribeSound(listener: (value: SoundPlayback) => void): () => void {
  const handler = (_event: unknown, event: SoundEvent) => {
    if (event.version === CONTRACT_VERSION && isSoundPlayback(event.value)) listener(event.value);
  };
  ipcRenderer.on(IPC.soundPlayback, handler);

  return () => {
    ipcRenderer.removeListener(IPC.soundPlayback, handler);
  };
}
