/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { contextBridge, ipcRenderer, webFrame } from "electron";
import { BRIDGE_KEY, CONTRACT_VERSION, IPC } from "../constants/ipc";
import type { DesktopApi, Input, Operation, Output, Request, Result } from "../config/ipc/schemas/contract";
import { isRecord } from "../config/shared/validation";
import { ApplicationFailure } from "../config/shared/messages/failure";
import { isUiScale, UI_SCALE } from "../config/settings/interface/interface";
import { subscribe, subscribeConfirmation, subscribeSound } from "./subscription";

async function invoke<K extends Operation>(operation: K, input: Input[K]): Promise<Result<Output[K]>> {
  const request: Request<K> = { version: CONTRACT_VERSION, input };
  const result: unknown = await ipcRenderer.invoke(IPC[operation], request);

  if (!isRecord(result) || result.version !== CONTRACT_VERSION) throw new ApplicationFailure({ id: "error.ipc.version" });
  if (result.ok !== true && result.ok !== false) throw new ApplicationFailure({ id: "error.invalid.request" });
  if (result.ok ? !Object.hasOwn(result, "value") : !isRecord(result.error)) throw new ApplicationFailure({ id: "error.invalid.request" });
  return result as Result<Output[K]>;
}

let appliedZoom: {
  requested: number;
  effective: number
} | null = null;

const api: DesktopApi = {
  changeGlobalShortcut: (value) => invoke("globalShortcutChange", value),
  changeBadge: (value) => invoke("badgeChange", value),
  changeNotifications: (value) => invoke("notificationChange", value),
  changeSound: (value) => invoke("soundChange", value),
  reportSoundFailure: (value) => invoke("soundFailure", value),
  subscribeSound,
  changeRegional: (value) => invoke("regionalChange", value),
  observeRegional: (revision) => invoke("regionalObserved", revision),
  changeSearch: (value) => invoke("searchChange", value),
  changeSearchHistory: (value) => invoke("searchHistory", value),
  observeSearch: (revision) => invoke("searchObserved", revision),
  changeShortcut: (value) => invoke("shortcutChange", value),
  observeShortcuts: (revision) => invoke("shortcutObserved", revision),
  setUpdatePreferences: (value) => invoke("updatePreferences", value),
  cancelUpdateDownload: () => invoke("updateCancelDownload", null),
  cancelUpdateApplication: () => invoke("updateCancelApply", null),
  restoreUpdateBackup: () => invoke("updateRestoreBackup", null),
  revealUpdateDownload: () => invoke("updateRevealDownload", null),
  showReleaseNotes: () => invoke("updateShowNotes", null),
  acknowledgeReleaseNotes: (version) => invoke("updateAcknowledgeNotes", version),
  checkUpdates: () => invoke("updateCheck", null),
  openUpdateRelease: () => invoke("updateOpenRelease", null),
  confirmAction: (action) => invoke("confirmationAction", action),
  respondToConfirmation: (value) => invoke("confirmationResponse", value),
  subscribeConfirmation,
  clearCache: () => invoke("clearCache", null),
  buildInfo: () => invoke("buildInfo", null),
  copyBuildInfo: () => invoke("copyBuildInfo", null),
  resetLocalData: () => invoke("resetLocalData", null),
  snapshot: () => invoke("snapshot", null),
  ready: (value) => invoke("ready", value),
  setDesktopSetting: (value) => invoke("desktopSetting", value),
  observeTitleBar: (visible) => invoke("titleBarObserved", visible),
  setAppearance: (value) => invoke("appearance", value),
  confirmAppearance: (value) => invoke("appearanceApplied", value),
  confirmInterface: (value) => invoke("interfaceApplied", value),
  reportFontDiscoveryFailure: (error) => invoke("fontDiscoveryFailed", error),
  projectUiScale: (percent) => {
    if (!isUiScale(percent)) return null;

    const factor = percent / UI_SCALE.initial;
    let effective = webFrame.getZoomFactor();
    if (appliedZoom?.requested !== factor || appliedZoom.effective !== effective) {
      appliedZoom = null;
      if (effective !== factor) {
        webFrame.setZoomFactor(factor);
        effective = webFrame.getZoomFactor();
      }
      appliedZoom = { requested: factor, effective };
    }

    const observed = Math.round(effective * UI_SCALE.initial);
    return isUiScale(observed) ? observed : null;
  },
  uploadSplashImage: (value) => invoke("splashImageUpload", value),
  saveSplashImage: (value) => invoke("splashImageSave", value),
  readSplashImage: (field) => invoke("splashImageRead", field),
  readSplashImageChunk: (value) => invoke("splashImageChunk", value),
  saveThemeBackground: (value) => invoke("themeBackgroundSave", value),
  readThemeBackground: () => invoke("themeBackgroundRead", null),
  uploadThemeBackground: (value) => invoke("themeBackgroundUpload", value),
  readThemeBackgroundChunk: (value) => invoke("themeBackgroundChunk", value),
  changeThemePreset: (value) => invoke("themePreset", value),
  importTheme: (value) => invoke("themeImport", value),
  exportTheme: (value) => invoke("themeExport", value),
  setApplicationIcon: (command) => invoke("applicationIcon", command),
  iconPreview: () => invoke("iconPreview", null),
  iconUpload: (value) => invoke("iconUpload", value),
  iconRead: (value) => invoke("iconRead", value),
  navigate: (page) => invoke("navigate", page),
  restart: () => invoke("restart", null),
  quit: () => invoke("quit", null),
  exportLogs: () => invoke("exportLogs", null),
  reportClientFailure: (error) => invoke("reportClientFailure", error ?? null),
  reportRendererOperation: (action) => invoke("reportRendererOperation", action),
  storageRoot: () => invoke("storageRoot", null),
  relocateStorage: () => invoke("relocateStorage", null),
  jobList: () => invoke("jobList", null),
  jobSubmit: (input) => invoke("jobSubmit", input),
  jobResult: (id) => invoke("jobResult", id),
  jobRemove: (id) => invoke("jobRemove", id),
  subscribe
};
contextBridge.exposeInMainWorld(BRIDGE_KEY, api);
