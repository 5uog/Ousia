/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const BRIDGE_KEY = "ousia";
export const CONTRACT_VERSION = 54;
const channel = (name: string) => `${BRIDGE_KEY}:${name}`;
export const IPC = Object.freeze({
  snapshot: channel("snapshot"),
  globalShortcutChange: channel("shortcuts:global-change"),
  badgeChange: channel("notifications:badge-change"),
  notificationChange: channel("notifications:change"),
  soundChange: channel("sound:change"),
  soundFailure: channel("sound:failure"),
  soundPlayback: channel("sound:playback"),
  regionalChange: channel("regional:change"),
  regionalObserved: channel("regional:observed"),
  searchChange: channel("search:change"),
  searchHistory: channel("search:history"),
  searchObserved: channel("search:observed"),
  shortcutChange: channel("shortcuts:change"),
  shortcutObserved: channel("shortcuts:observed"),
  updatePreferences: channel("updates:preferences"),
  updateCancelDownload: channel("updates:cancel-download"),
  updateCancelApply: channel("updates:cancel-apply"),
  updateRestoreBackup: channel("updates:restore-backup"),
  updateRevealDownload: channel("updates:reveal-download"),
  updateShowNotes: channel("updates:show-notes"),
  updateAcknowledgeNotes: channel("updates:acknowledge-notes"),
  updateCheck: channel("updates:check"),
  updateOpenRelease: channel("updates:open-release"),
  ready: channel("ready"),
  changed: channel("changed"),
  confirmationRequested: channel("confirmation:requested"),
  confirmationAction: channel("confirmation:action"),
  confirmationResponse: channel("confirmation:response"),

  appearance: channel("appearance"),
  appearanceApplied: channel("appearance:applied"),
  interfaceApplied: channel("interface:applied"),
  fontDiscoveryFailed: channel("interface:font-discovery-failed"),
  splashImageUpload: channel("splash:image:upload"),
  splashImageSave: channel("splash:image:save"),
  splashImageRead: channel("splash:image:read"),
  splashImageChunk: channel("splash:image:chunk"),
  themeBackgroundSave: channel("theme:background:save"),
  themeBackgroundRead: channel("theme:background:read"),
  themeBackgroundUpload: channel("theme:background:upload"),
  themeBackgroundChunk: channel("theme:background:chunk"),
  themePreset: channel("theme:preset"),
  themeImport: channel("theme:import"),
  themeExport: channel("theme:export"),
  desktopSetting: channel("desktop-setting"),
  titleBarObserved: channel("title-bar:observed"),
  applicationIcon: channel("application-icon"),
  iconPreview: channel("application-icon:preview"),
  iconUpload: channel("application-icon:upload"),
  iconRead: channel("application-icon:read"),

  navigate: channel("navigate"),
  restart: channel("restart"),
  quit: channel("quit"),
  exportLogs: channel("logs:export"),
  reportClientFailure: channel("logs:client-failure"),
  reportRendererOperation: channel("logs:renderer-operation"),

  storageRoot: channel("storage:root"),
  relocateStorage: channel("storage:relocate"),
  jobList: channel("jobs:list"),
  jobSubmit: channel("jobs:submit"),
  jobResult: channel("jobs:result"),
  jobRemove: channel("jobs:remove"),

  clearCache: channel("debug:clear-cache"),
  buildInfo: channel("debug:build-info"),
  copyBuildInfo: channel("debug:copy-build-info"),
  resetLocalData: channel("debug:reset-local-data")
});

export const SPLASH_BRIDGE_KEY = `${BRIDGE_KEY}Splash` as const;
export const SPLASH_IPC = Object.freeze({ logo: channel("splash:logo"), read: channel("splash:read"), background: channel("splash:background"), ready: channel("splash:ready"), start: channel("splash:start"), playback: channel("splash:playback") });
export const SPLASH_PLAYBACK = Object.freeze({ started: "started", failed: "failed" } as const);
export const SPLASH_PRESENTATION = Object.freeze({ static: "static", dedicatedFallback: "dedicated-fallback", animated: "animated", failed: "failed" } as const);

export const SPLASH_EVENT_FIELDS = Object.freeze({ ready: 2, playback: 2 });

export const RENDERER_OPERATION = Object.freeze({ outlineEnabled: "outline-enabled", outlineDisabled: "outline-disabled", gridEnabled: "grid-enabled", gridDisabled: "grid-disabled", trayCancelled: "tray-cancelled", themeCancelled: "theme-cancelled", visualsCancelled: "visuals-cancelled", splashSizeCancelled: "splash-size-cancelled", splashImageCancelled: "splash-image-cancelled", backgroundCancelled: "background-cancelled" } as const);
