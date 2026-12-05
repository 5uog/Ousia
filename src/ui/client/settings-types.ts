/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { StorageSettingsState } from "./storage-settings";
import type { MaintenanceState } from "./maintenance";
import type { DisplayOption } from "../../config/settings/window-geometry";
import type { DesktopSettingId, DesktopSettingsSnapshot, DesktopValues } from "../../config/settings/desktop";
import type { Appearance } from "../../config/settings/appearance";
import type { SettingsCategory } from "../../config/ui/settings-categories";
import type { Message } from "../../config/shared/messages/types";
import type { ApplicationIconState, IconCommand } from "../../config/settings/application-icon";
import type { IconAsset } from "./icons/preview";

export type SettingsProps = {
  category: SettingsCategory;
  error: Message | null;
  storage: StorageSettingsState;
  maintenance: MaintenanceState;
  appearance: Readonly<Appearance>;
  desktopSettings: DesktopSettingsSnapshot;
  displays: readonly DisplayOption[];
  changeDesktop: <K extends DesktopSettingId>(key: K, value: DesktopValues[K]) => void;
  icon: ApplicationIconState;
  iconPreview: IconAsset | null;
  changeIcon: (command: IconCommand) => Promise<Message | null>;
  text: (message: Message) => string;
  change: (value: Appearance) => void;
  busy: boolean;
  restart: () => void;
  debugOutline: boolean;
  debugGrid: boolean;
  toggleOutline: () => void;
  toggleGrid: () => void
};
