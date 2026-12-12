/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { contextBridge, ipcRenderer } from "electron";
import { SPLASH_IPC, SPLASH_BRIDGE_KEY } from "../constants/ipc";
import type { SplashApi } from "../config/ipc/schemas/contract";

const api: SplashApi = {
  logo: () => ipcRenderer.invoke(SPLASH_IPC.logo),
  read: (offset) => ipcRenderer.invoke(SPLASH_IPC.read, offset),
  readBackground: (offset) => ipcRenderer.invoke(SPLASH_IPC.background, offset),
  ready: (result, backgroundFailed) => ipcRenderer.send(SPLASH_IPC.ready, result, backgroundFailed),
  onStart: (listener) => {
    const notify = () => listener();
    ipcRenderer.once(SPLASH_IPC.start, notify);
    return () => {
      ipcRenderer.removeListener(SPLASH_IPC.start, notify);
    };
  },
  playback: (result, diagnostic) => ipcRenderer.send(SPLASH_IPC.playback, result, diagnostic)
};

contextBridge.exposeInMainWorld(SPLASH_BRIDGE_KEY, api);
