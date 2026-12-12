/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { SoundChange, SoundFailure, SoundPlayback, SoundSnapshot } from "../../settings/notifications/sound";
import type { BadgeChange, BadgeSnapshot } from "../../settings/notifications/badge";
import type { NotificationChange, NotificationSnapshot } from "../../settings/notifications/desktop";
import type { RegionalChange, RegionalSnapshot } from "../../settings/regional/preferences";
import type { SearchChange, SearchHistoryChange, SearchSnapshot } from "../../settings/operation/search";
import type { GlobalShortcutChange, GlobalShortcutSnapshot } from "../../settings/operation/global-shortcut";
import type { ShortcutChange, ShortcutSnapshot } from "../../settings/operation/shortcuts";
import type { UpdatePreferenceChange } from "../../settings/updates/preferences";
import type { UpdateSnapshot } from "../../settings/updates/state";
import type { CONTRACT_VERSION, IPC, SPLASH_PRESENTATION, SPLASH_PLAYBACK } from "../../../constants/ipc";
import type { ApplicationIconState, IconWireCommand, IconPreviewDescriptor, IconRead, Crop, GifMetadata } from "../../settings/image/application-icon";
import type { BinaryUpload } from "../../settings/image/binary-transfer";
import type { BuildInfo } from "../../app/build-info";
import type { AppearanceChange } from "../../settings/appearance/appearance-definition";
import type { DisplayOption } from "../../settings/desktop/window-geometry";
import type { DesktopSettingChange, DesktopSettingsSnapshot } from "../../settings/desktop/desktop";
import type { Appearance, Theme } from "../../settings/appearance/appearance";
import type { ThemeTransferCommand } from "../../settings/theme/theme-transfer";
import type { ThemePresetCommand } from "../../settings/theme/theme-presets";
import type { SplashImageChange, SplashImageField, SplashGifRepetition } from "../../settings/splash/splash";
import type { ThemeBackgroundChange, ThemeBackgroundAsset, ThemeBackgroundRead } from "../../settings/theme/theme-background";
import type { FontDiscoveryError, InterfaceObservation } from "../../settings/interface/interface";
import type { AppearanceProjection } from "../../settings/theme/theme";
import type { LogEntry } from "../../event-stream/entry";
import type { CalculationInput } from "../../runtime/contract";
import type { JobRecord, JobArtifact } from "../../jobs/contract";
import type { NavigationState } from "../../ui/navigation/navigation-pages";
import type { SettingsCategory } from "../../ui/navigation/settings-categories";
import type { NavigationIntent, Page } from "../../ui/navigation/navigation";
import type { RendererOperation } from "../operations/renderer-operation";
import type { ConfirmationRequest, ConfirmationResponse, RendererConfirmationAction } from "../../app/desktop/dialog";
import type { ErrorId, Message } from "../../shared/messages/types";

export type Snapshot = Readonly<{
  badge: BadgeSnapshot;
  notifications: NotificationSnapshot;
  sound: SoundSnapshot;
  regional: RegionalSnapshot;
  search: SearchSnapshot;
  shortcuts: ShortcutSnapshot;
  globalShortcut: GlobalShortcutSnapshot;
  updates: UpdateSnapshot;
  product: string;
  presenceLabel: "ui.show_taskbar" | "ui.show_dock" | "ui.keep_minimized_window";
  version: string;
  licenceRequired: boolean;
  appearance: Readonly<Appearance>;
  appearanceRevision: number;
  projectionRevision: number;
  resolvedTheme: Theme;
  desktopSettings: DesktopSettingsSnapshot;
  displays: readonly DisplayOption[];
  applicationIcon: ApplicationIconState;
  page: Page;
  settingsCategory: SettingsCategory;
  unread: number;
  revision: number;
  logs: readonly LogEntry[];
  logRevision: number;
  jobRevision: number
}>;

export type Result<T> = {
  version: typeof CONTRACT_VERSION;
  ok: true;
  value: T
} | {
  version: typeof CONTRACT_VERSION;
  ok: false;
  error: Message<ErrorId>
};
export type Operation = Exclude<keyof typeof IPC, "changed" | "confirmationRequested" | "soundPlayback">;

export const ICON_CLIENT_FAILURE_LOGS = { "error.splash.background.invalid": "log.splash.background.failed", "error.splash.image.invalid": "log.splash.image.failed", "error.app.icon.decode_failed": "log.app.icon.failed", "error.app.icon.source_too_large": "log.app.icon.failed", "error.theme.background.invalid": "log.theme.background.failed", "error.theme.background.decode_failed": "log.theme.background.failed", "error.theme.background.source_too_large": "log.theme.background.failed" } as const;
export type IconClientFailure = keyof typeof ICON_CLIENT_FAILURE_LOGS;
export type ClientFailure = IconClientFailure | null | Readonly<{
  error: IconClientFailure | null;
  detail: string
}>;

export type Input = {
  badgeChange: BadgeChange;
  notificationChange: NotificationChange;
  soundChange: SoundChange;
  soundFailure: SoundFailure;
  regionalChange: RegionalChange;
  regionalObserved: number;
  searchChange: SearchChange;
  searchHistory: SearchHistoryChange;
  searchObserved: number;
  shortcutChange: ShortcutChange;
  globalShortcutChange: GlobalShortcutChange;
  shortcutObserved: number;
  updatePreferences: UpdatePreferenceChange;
  updateCancelDownload: null;
  updateCancelApply: null;
  updateRestoreBackup: null;
  updateRevealDownload: null;
  updateShowNotes: null;
  updateAcknowledgeNotes: string;
  updateCheck: null;
  updateOpenRelease: null;
  confirmationAction: RendererConfirmationAction;
  confirmationResponse: ConfirmationResponse;
  clearCache: null;
  buildInfo: null;
  copyBuildInfo: null;
  resetLocalData: null;
  snapshot: null;
  ready: NavigationState;
  appearance: AppearanceChange;
  appearanceApplied: AppearanceProjection;
  interfaceApplied: InterfaceObservation;
  fontDiscoveryFailed: FontDiscoveryError;
  splashImageUpload: BinaryUpload<SplashImageField>;
  splashImageSave: SplashImageChange;
  splashImageRead: SplashImageField;
  splashImageChunk: ThemeBackgroundRead & {
    field: SplashImageField
  };
  themeBackgroundSave: ThemeBackgroundChange;
  themeBackgroundRead: null;
  themeBackgroundUpload: BinaryUpload<"themeBackground">;
  themeBackgroundChunk: ThemeBackgroundRead;
  themePreset: ThemePresetCommand;
  themeImport: ThemeTransferCommand;
  themeExport: ThemeTransferCommand;
  desktopSetting: DesktopSettingChange;
  titleBarObserved: boolean;
  applicationIcon: IconWireCommand;
  iconUpload: BinaryUpload<"icon">;
  iconRead: IconRead;
  iconPreview: null;
  navigate: NavigationIntent;
  restart: null;
  quit: null;
  exportLogs: null;
  reportClientFailure: ClientFailure;
  reportRendererOperation: RendererOperation;
  storageRoot: null;
  relocateStorage: null;
  jobList: null;
  jobSubmit: CalculationInput;
  jobResult: string;
  jobRemove: string
};

export type Output = {
  badgeChange: Snapshot;
  notificationChange: Snapshot;
  soundChange: Snapshot;
  soundFailure: boolean;
  regionalChange: Snapshot;
  regionalObserved: Snapshot;
  searchChange: Snapshot;
  searchHistory: Snapshot;
  searchObserved: Snapshot;
  shortcutChange: Snapshot;
  globalShortcutChange: Snapshot;
  shortcutObserved: Snapshot;
  updatePreferences: Snapshot;
  updateCancelDownload: boolean;
  updateCancelApply: boolean;
  updateRestoreBackup: boolean;
  updateRevealDownload: boolean;
  updateShowNotes: Snapshot;
  updateAcknowledgeNotes: boolean;
  updateCheck: Snapshot;
  updateOpenRelease: boolean;
  confirmationAction: boolean;
  confirmationResponse: boolean;
  clearCache: boolean;
  buildInfo: BuildInfo;
  copyBuildInfo: boolean;
  resetLocalData: boolean;
  snapshot: Snapshot;
  ready: boolean;
  appearance: Snapshot;
  appearanceApplied: Snapshot;
  interfaceApplied: Snapshot;
  fontDiscoveryFailed: boolean;
  splashImageUpload: boolean;
  splashImageSave: Snapshot;
  splashImageRead: ThemeBackgroundAsset | null;
  splashImageChunk: ArrayBuffer;
  themeBackgroundSave: Snapshot;
  themeBackgroundRead: ThemeBackgroundAsset | null;
  themeBackgroundUpload: boolean;
  themeBackgroundChunk: ArrayBuffer;
  themePreset: Snapshot;
  themeImport: Snapshot;
  themeExport: boolean;
  desktopSetting: Snapshot;
  titleBarObserved: boolean;
  applicationIcon: Snapshot;
  iconPreview: IconPreviewDescriptor | null;
  iconUpload: boolean;
  iconRead: ArrayBuffer;
  navigate: Snapshot;
  restart: boolean;
  quit: boolean;
  exportLogs: boolean;
  reportClientFailure: boolean;
  reportRendererOperation: boolean;
  storageRoot: string;
  relocateStorage: string;
  jobList: JobRecord[];
  jobSubmit: JobRecord;
  jobResult: JobArtifact;
  jobRemove: boolean
};

export type Request<K extends Operation> = {
  version: typeof CONTRACT_VERSION;
  input: Input[K]
};

export type ChangeEvent = {
  version: typeof CONTRACT_VERSION;
  value: Snapshot
};

export type SoundEvent = {
  version: typeof CONTRACT_VERSION;
  value: SoundPlayback
};

export type ConfirmationEvent = {
  version: typeof CONTRACT_VERSION;
  value: ConfirmationRequest
};

export interface DesktopApi {
  changeGlobalShortcut(value: GlobalShortcutChange): Promise<Result<Snapshot>>;
  changeBadge(value: BadgeChange): Promise<Result<Snapshot>>;
  changeNotifications(value: NotificationChange): Promise<Result<Snapshot>>;
  changeSound(value: SoundChange): Promise<Result<Snapshot>>;
  reportSoundFailure(value: SoundFailure): Promise<Result<boolean>>;
  subscribeSound(listener: (value: SoundPlayback) => void): () => void;
  changeRegional(value: RegionalChange): Promise<Result<Snapshot>>;
  observeRegional(revision: number): Promise<Result<Snapshot>>;
  changeSearch(value: SearchChange): Promise<Result<Snapshot>>;
  changeSearchHistory(value: SearchHistoryChange): Promise<Result<Snapshot>>;
  observeSearch(revision: number): Promise<Result<Snapshot>>;
  changeShortcut(value: ShortcutChange): Promise<Result<Snapshot>>;
  observeShortcuts(revision: number): Promise<Result<Snapshot>>;
  setUpdatePreferences(value: UpdatePreferenceChange): Promise<Result<Snapshot>>;
  cancelUpdateDownload(): Promise<Result<boolean>>;
  cancelUpdateApplication(): Promise<Result<boolean>>;
  restoreUpdateBackup(): Promise<Result<boolean>>;
  revealUpdateDownload(): Promise<Result<boolean>>;
  showReleaseNotes(): Promise<Result<Snapshot>>;
  acknowledgeReleaseNotes(version: string): Promise<Result<boolean>>;
  checkUpdates(): Promise<Result<Snapshot>>;
  openUpdateRelease(): Promise<Result<boolean>>;
  confirmAction(action: RendererConfirmationAction): Promise<Result<boolean>>;
  respondToConfirmation(value: ConfirmationResponse): Promise<Result<boolean>>;
  subscribeConfirmation(listener: (value: ConfirmationRequest) => void): () => void;
  clearCache(): Promise<Result<boolean>>;
  buildInfo(): Promise<Result<BuildInfo>>;
  copyBuildInfo(): Promise<Result<boolean>>;
  resetLocalData(): Promise<Result<boolean>>;
  snapshot(): Promise<Result<Snapshot>>;
  ready(value: NavigationState): Promise<Result<boolean>>;
  setAppearance(value: AppearanceChange): Promise<Result<Snapshot>>;
  confirmAppearance(value: AppearanceProjection): Promise<Result<Snapshot>>;
  confirmInterface(value: InterfaceObservation): Promise<Result<Snapshot>>;
  projectUiScale(percent: number): number | null;
  reportFontDiscoveryFailure(error: FontDiscoveryError): Promise<Result<boolean>>;
  uploadSplashImage(value: BinaryUpload<SplashImageField>): Promise<Result<boolean>>;
  saveSplashImage(value: SplashImageChange): Promise<Result<Snapshot>>;
  readSplashImage(field: SplashImageField): Promise<Result<ThemeBackgroundAsset | null>>;
  readSplashImageChunk(value: ThemeBackgroundRead & {
    field: SplashImageField
  }): Promise<Result<ArrayBuffer>>;
  saveThemeBackground(value: ThemeBackgroundChange): Promise<Result<Snapshot>>;
  readThemeBackground(): Promise<Result<ThemeBackgroundAsset | null>>;
  uploadThemeBackground(value: BinaryUpload<"themeBackground">): Promise<Result<boolean>>;
  readThemeBackgroundChunk(value: ThemeBackgroundRead): Promise<Result<ArrayBuffer>>;
  changeThemePreset(command: ThemePresetCommand): Promise<Result<Snapshot>>;
  importTheme(command: ThemeTransferCommand): Promise<Result<Snapshot>>;
  exportTheme(command: ThemeTransferCommand): Promise<Result<boolean>>;
  setDesktopSetting(value: DesktopSettingChange): Promise<Result<Snapshot>>;
  observeTitleBar(visible: boolean): Promise<Result<boolean>>;
  setApplicationIcon(command: IconWireCommand): Promise<Result<Snapshot>>;
  iconPreview(): Promise<Result<IconPreviewDescriptor | null>>;
  iconUpload(value: BinaryUpload<"icon">): Promise<Result<boolean>>;
  iconRead(value: IconRead): Promise<Result<ArrayBuffer>>;
  navigate(page: NavigationIntent): Promise<Result<Snapshot>>;
  restart(): Promise<Result<boolean>>;
  quit(): Promise<Result<boolean>>;
  exportLogs(): Promise<Result<boolean>>;
  reportClientFailure(error?: ClientFailure): Promise<Result<boolean>>;
  reportRendererOperation(action: RendererOperation): Promise<Result<boolean>>;
  storageRoot(): Promise<Result<string>>;
  relocateStorage(): Promise<Result<string>>;
  jobList(): Promise<Result<JobRecord[]>>;
  jobSubmit(input: CalculationInput): Promise<Result<JobRecord>>;
  jobResult(id: string): Promise<Result<JobArtifact>>;
  jobRemove(id: string): Promise<Result<boolean>>;
  subscribe(listener: (snapshot: Snapshot) => void): () => void;
}

export type SplashLogo = Readonly<{
  syncReducedMotion: boolean;
  size: number;
  speed: number;
  repetition: SplashGifRepetition;
  background: Readonly<{
    color: string | null;
    byteLength: number;
    mime: string | null
  }>;
  dedicated: Readonly<{
    byteLength: number;
    mime: string;
    animated: boolean;
    frame: number;
    crop: Readonly<Crop> | null;
    target: Readonly<{
      width: number;
      height: number
    }>
  }> | null;
  fallback: string;
  animation: Readonly<{
    byteLength: number;
    metadata: GifMetadata;
    crop: Readonly<Crop>
  }> | null
}>;

export type SplashResult = (typeof SPLASH_PRESENTATION)[keyof typeof SPLASH_PRESENTATION];
export type SplashPresentation = Exclude<SplashResult, typeof SPLASH_PRESENTATION.failed | typeof SPLASH_PRESENTATION.dedicatedFallback>;

export type SplashPlayback = (typeof SPLASH_PLAYBACK)[keyof typeof SPLASH_PLAYBACK];

export interface SplashApi {
  logo(): Promise<SplashLogo>;
  read(offset: number): Promise<ArrayBuffer>;
  readBackground(offset: number): Promise<ArrayBuffer>;
  ready(result: SplashResult, backgroundFailed: boolean): void;
  onStart(listener: () => void): () => void;
  playback(result: SplashPlayback, diagnostic?: string): void;
}
