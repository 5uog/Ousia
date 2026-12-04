/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ipcRenderer } from "electron";
import { CONTRACT_VERSION, IPC } from "../config/ipc/channels";
import type { ChangeEvent, Snapshot } from "../config/ipc/contract";

export function subscribe(listener: (value: Snapshot) => void): () => void {
  const handler = (_event: unknown, event: ChangeEvent) => {
    if (event.version === CONTRACT_VERSION) listener(event.value);
  };
  ipcRenderer.on(IPC.changed, handler);

  return () => {
    ipcRenderer.removeListener(IPC.changed, handler);
  };
}
