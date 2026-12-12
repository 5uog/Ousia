/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { Operation } from "../schemas/contract";
import type { Message } from "../../shared/messages/types";

export const SETTING_OPERATION_LABELS: Readonly<Partial<Record<Operation, Message<"log.settings.operation.failed">["params"]["operation"]["id"]>>> = Object.freeze({
  globalShortcutChange: "ui.log.operation.globalShortcut",
  badgeChange: "ui.log.operation.notifications",
  notificationChange: "ui.log.operation.notifications",
  soundChange: "ui.log.operation.notifications",
  regionalChange: "ui.log.operation.regional",
  regionalObserved: "ui.log.operation.regional",
  searchChange: "ui.log.operation.search",
  searchHistory: "ui.log.operation.searchHistory",
  searchObserved: "ui.log.operation.search",
  shortcutChange: "ui.log.operation.shortcut",
  appearance: "ui.log.operation.appearance",
  appearanceApplied: "ui.log.operation.appearance",
  interfaceApplied: "ui.log.operation.appearance",
  splashImageUpload: "ui.log.operation.splashImage",
  splashImageSave: "ui.log.operation.splashImage",
  splashImageRead: "ui.log.operation.splashImageRead",
  splashImageChunk: "ui.log.operation.splashImageRead",
  themeBackgroundSave: "ui.log.operation.themeBackground",
  themeBackgroundRead: "ui.log.operation.themeBackgroundRead",
  themeBackgroundChunk: "ui.log.operation.themeBackgroundRead",
  themeBackgroundUpload: "ui.log.operation.themeBackground",
  themePreset: "ui.log.operation.themePreset",
  themeImport: "ui.log.operation.themeImport",
  themeExport: "ui.log.operation.themeExport",
  applicationIcon: "ui.log.operation.icon",
  iconPreview: "ui.log.operation.iconPreview",
  iconUpload: "ui.log.operation.iconUpload",
  iconRead: "ui.log.operation.iconRead",

  navigate: "ui.log.operation.navigate",
  restart: "ui.log.operation.restart",
  quit: "ui.log.value.quit",
  reportRendererOperation: "ui.log.operation.report",

  exportLogs: "ui.log.operation.logExport",
  storageRoot: "ui.log.operation.storageRoot",
  relocateStorage: "ui.log.operation.relocate",
  clearCache: "ui.log.operation.cache",
  buildInfo: "ui.log.operation.buildInfo",
  copyBuildInfo: "ui.log.operation.copy",
  resetLocalData: "ui.log.operation.reset"
});
