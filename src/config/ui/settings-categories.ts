/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { MessageId } from "../shared/messages/types";

export const SETTINGS_CATEGORIES = [
  {
    id: "general",
    label: "ui.settings.category.general",
    sections: [
      { id: "language", label: "ui.settings.section.general.language" },
      { id: "startup", label: "ui.settings.section.general.startup" },
      { id: "exit", label: "ui.settings.section.general.exit" }
    ]
  },
  {
    id: "window",
    label: "ui.settings.category.window",
    sections: [
      { id: "display", label: "ui.settings.section.window.display" },
      { id: "geometry", label: "ui.settings.section.window.geometry" },
      { id: "close", label: "ui.settings.section.window.close" }
    ]
  },
  {
    id: "interface",
    label: "ui.appearance",
    sections: [
      { id: "typography", label: "ui.settings.section.interface.typography" },
      { id: "sidebar", label: "ui.settings.section.interface.sidebar" },
      { id: "auxiliary", label: "ui.settings.section.interface.auxiliary" },
      { id: "layout", label: "ui.settings.section.interface.layout" },
      { id: "animation", label: "ui.settings.section.interface.animation" }
    ]
  },
  {
    id: "theme",
    label: "ui.theme",
    sections: [
      { id: "management", label: "ui.settings.section.theme.management" },
      { id: "colors", label: "ui.settings.section.theme.colors" },
      { id: "effects", label: "ui.settings.section.theme.effects" },
      { id: "background", label: "ui.settings.section.theme.background" },
      { id: "accessibility", label: "ui.settings.section.theme.accessibility" }
    ]
  },
  {
    id: "application-icon",
    label: "ui.icon",
    sections: [
      { id: "selection", label: "ui.settings.section.application-icon.selection" },
      { id: "editor", label: "ui.settings.section.application-icon.editor" },
      { id: "gif", label: "ui.settings.section.application-icon.gif" }
    ]
  },
  {
    id: "splash",
    label: "ui.settings.category.splash",
    sections: [
      { id: "basic", label: "ui.settings.section.splash.basic" },
      { id: "appearance", label: "ui.settings.section.splash.appearance" },
      { id: "gif", label: "ui.settings.section.splash.gif" }
    ]
  },
  {
    id: "operation",
    label: "ui.settings.category.operation",
    sections: [
      { id: "shortcuts", label: "ui.settings.section.operation.shortcuts" },
      { id: "search", label: "ui.settings.section.operation.search" },
      { id: "forms", label: "ui.settings.section.operation.forms" },
      { id: "tables", label: "ui.settings.section.operation.tables" }
    ]
  },
  {
    id: "regional",
    label: "ui.settings.category.regional",
    sections: [
      { id: "datetime", label: "ui.settings.section.regional.datetime" },
      { id: "numbers", label: "ui.settings.section.regional.numbers" },
      { id: "currency", label: "ui.settings.section.regional.currency" }
    ]
  },
  {
    id: "notifications",
    label: "ui.settings.category.notifications",
    sections: [
      { id: "desktop", label: "ui.settings.section.notifications.desktop" },
      { id: "sound", label: "ui.settings.section.notifications.sound" },
      { id: "badge", label: "ui.settings.section.notifications.badge" }
    ]
  },
  {
    id: "privacy",
    label: "ui.settings.category.privacy",
    sections: [
      { id: "screen", label: "ui.settings.section.privacy.screen" },
      { id: "access", label: "ui.settings.section.privacy.access" },
      { id: "data", label: "ui.settings.section.privacy.data" }
    ]
  },
  {
    id: "performance",
    label: "ui.settings.category.performance",
    sections: [
      { id: "graphics", label: "ui.settings.section.performance.graphics" },
      { id: "power", label: "ui.settings.section.performance.power" },
      { id: "compute", label: "ui.settings.section.performance.compute" },
      { id: "jobs", label: "ui.settings.section.performance.jobs" },
      { id: "monitoring", label: "ui.settings.section.performance.monitoring" }
    ]
  },
  {
    id: "storage",
    label: "ui.settings.category.storage",
    sections: [
      { id: "filesystem", label: "ui.settings.section.storage.filesystem" },
      { id: "database", label: "ui.settings.section.storage.database" },
      { id: "cache", label: "ui.settings.section.storage.cache" },
      { id: "retention", label: "ui.settings.section.storage.retention" }
    ]
  },
  {
    id: "backup",
    label: "ui.settings.category.backup",
    sections: [
      { id: "automatic", label: "ui.settings.section.backup.automatic" },
      { id: "format", label: "ui.settings.section.backup.format" },
      { id: "settings", label: "ui.settings.section.backup.settings" }
    ]
  },
  {
    id: "logs",
    label: "ui.settings.category.logs",
    sections: [
      { id: "retention", label: "ui.settings.section.logs.retention" },
      { id: "display", label: "ui.settings.section.logs.display" },
      { id: "export", label: "ui.settings.section.logs.export" }
    ]
  },
  {
    id: "updates",
    label: "ui.settings.category.updates",
    sections: [
      { id: "check", label: "ui.settings.section.updates.check" },
      { id: "apply", label: "ui.settings.section.updates.apply" },
      { id: "release", label: "ui.settings.section.updates.release" }
    ]
  },
  {
    id: "debug",
    label: "ui.debug",
    sections: [
      { id: "interface", label: "ui.settings.section.debug.interface" },
      { id: "runtime", label: "ui.settings.section.debug.runtime" },
      { id: "data", label: "ui.settings.section.debug.data" },
      { id: "maintenance", label: "ui.settings.section.debug.maintenance" },
      { id: "build", label: "ui.settings.section.debug.build" }
    ]
  }
] as const satisfies readonly {
  id: string;
  label: MessageId;
  sections: readonly {
    id: string;
    label: MessageId
  }[]
}[];

export type SettingsCategory = (typeof SETTINGS_CATEGORIES)[number]["id"];
export type SettingsSectionId<C extends SettingsCategory> = Extract<(typeof SETTINGS_CATEGORIES)[number], {
  id: C
}>["sections"][number]["id"];
export const DEFAULT_SETTINGS_CATEGORY: SettingsCategory = "general";

export function isSettingsCategory(value: unknown): value is SettingsCategory {
  return SETTINGS_CATEGORIES.some(({ id }) => value === id);
}
