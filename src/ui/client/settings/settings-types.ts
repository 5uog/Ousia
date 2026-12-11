/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { SoundChange, SoundSnapshot } from "../../../config/settings/notifications/sound";
import type { BadgeChange, BadgeSnapshot } from "../../../config/settings/notifications/badge";
import type { NotificationChange, NotificationSnapshot } from "../../../config/settings/notifications/desktop";
import type { RegionalChange, RegionalSnapshot } from "../../../config/settings/regional/preferences";
import type { SearchChange, SearchHistoryChange, SearchSnapshot } from "../../../config/settings/operation/search";
import type { GlobalShortcutChange, GlobalShortcutSnapshot } from "../../../config/settings/operation/global-shortcut";
import type { ShortcutChange, ShortcutSnapshot } from "../../../config/settings/operation/shortcuts";
import type { UpdateSnapshot } from "../../../config/settings/updates/state";
import type { useLocalFonts } from "../appearance/font-discovery";
import type { StorageSettingsState } from "./storage-settings";
import type { MaintenanceState } from "./maintenance";
import type { DisplayOption } from "../../../config/settings/desktop/window-geometry";
import type { DesktopSettingId, DesktopSettingsSnapshot, DesktopValues } from "../../../config/settings/desktop/desktop";
import type { BackgroundProjection } from "../images/theme-background";
import type { SplashImageField } from "../../../config/settings/splash/splash";
import type { ThemeBackgroundEdit } from "../../../config/settings/theme/theme-background";
import type { ThemeColors } from "../../../config/settings/theme/theme-colors";
import type { ThemePresetAction } from "../../../config/settings/theme/theme-presets";
import type { CustomTheme } from "../../../config/settings/theme/custom-theme";
import type { Appearance, Theme } from "../../../config/settings/appearance/appearance";
import type { SettingsCategory } from "../../../config/ui/navigation/settings-categories";
import type { Message } from "../../../config/shared/messages/types";
import type { ApplicationIconState, IconCommand } from "../../../config/settings/image/application-icon";
import type { IconAsset } from "../icons/preview";

export type SettingsProps = {
  category: SettingsCategory;
  version: string;
  navigateCategory: (category: SettingsCategory) => void;
  badge: BadgeSnapshot;
  changeBadge: (change: BadgeChange) => Promise<boolean>;
  notifications: NotificationSnapshot;
  changeNotifications: (change: NotificationChange) => Promise<boolean>;
  sound: SoundSnapshot;
  changeSound: (change: SoundChange) => Promise<boolean>;
  regional: RegionalSnapshot;
  changeRegional: (change: RegionalChange) => Promise<boolean>;
  search: SearchSnapshot;
  changeSearch: (change: SearchChange) => Promise<boolean>;
  changeSearchHistory: (change: SearchHistoryChange) => Promise<boolean>;
  shortcuts: ShortcutSnapshot;
  globalShortcut: GlobalShortcutSnapshot;
  changeGlobalShortcut: (change: GlobalShortcutChange) => Promise<boolean>;
  changeShortcut: (change: ShortcutChange) => Promise<boolean>;
  updates: UpdateSnapshot;
  localFonts: ReturnType<typeof useLocalFonts>;
  storage: StorageSettingsState;
  maintenance: MaintenanceState;
  appearance: Readonly<Appearance>;
  previewTheme: (value: CustomTheme | null) => void;
  backgroundPreview: BackgroundProjection | null;
  changeSplashImage: (field: SplashImageField, data: ArrayBuffer | null) => Promise<boolean>;
  changeBackground: (edit: ThemeBackgroundEdit) => Promise<boolean>;
  changePreset: (command: ThemePresetAction) => Promise<boolean>;
  transferTheme: (action: "import" | "export", id: string | null) => Promise<boolean>;
  themeDefaults: Readonly<Record<Theme, ThemeColors>>;
  desktopSettings: DesktopSettingsSnapshot;
  displays: readonly DisplayOption[];
  changeDesktop: <K extends DesktopSettingId>(key: K, value: DesktopValues[K]) => void;
  icon: ApplicationIconState;
  iconPreview: IconAsset | null;
  changeIcon: (command: IconCommand) => Promise<void>;
  text: (message: Message) => string;
  change: (value: Appearance) => void;
  busy: boolean;
  restart: () => void;
  debugOutline: boolean;
  debugGrid: boolean;
  toggleOutline: () => void;
  toggleGrid: () => void
};
