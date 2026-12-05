/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DESKTOP_PLATFORMS } from "../../config/app/platform";
import { PRODUCT } from "../../config/app/paths";
import { DEFAULT_APPEARANCE } from "../../config/settings/defaults";
import type { IconCommand, IconSnapshot } from "../../config/settings/application-icon";
import { createApplicationIcons } from "../icons/state";
import { appearanceMessages } from "../../config/settings/appearance-log";
import { INITIAL_SETTING_REVISION } from "../../config/settings/definition";
import type { AppearanceChange } from "../../config/settings/appearance-definition";
import { isAppearance, sameAppearance } from "../../config/settings/appearance";
import type { Appearance } from "../../config/settings/appearance";
import { DEFAULT_PAGE, LOG_PAGE } from "../../config/ui/navigation";
import { DEFAULT_SETTINGS_CATEGORY } from "../../config/ui/settings-categories";
import { isNavigationIntent } from "../../config/ui/navigation";
import { isNonnegativeInteger } from "../../config/shared/validation";
import { ApplicationFailure } from "../../config/shared/messages/failure";
import type { NavigationIntent, Page } from "../../config/ui/navigation";
import type { Snapshot } from "../../config/ipc/contract";
import type { LogDiagnostic, LogSource } from "../../config/event-stream/entry";
import { DEFAULT_LOG_LEVEL } from "../../config/event-stream/logging";
import { DEFAULT_LOG_SOURCE } from "../../config/event-stream/entry";
import type { Level } from "../../config/event-stream/logging";
import type { ErrorId, LogId, Message } from "../../config/shared/messages/types";
import { defaultDesktopSettings } from "../../config/settings/desktop";
import type { DesktopSettingChange } from "../../config/settings/desktop";
import type { DisplayOption } from "../../config/settings/window-geometry";
import type { DesktopSettings } from "./desktop-settings";
import { createEventStream } from "../../event-stream/stream";

export function createApplication(version: string, initial: Appearance = DEFAULT_APPEARANCE, persistAppearance?: (value: Appearance) => void, initialIcon?: IconSnapshot, persistIcon?: (value: IconSnapshot) => void, desktopSettings?: DesktopSettings) {
  let appearance: Appearance = { ...initial };
  let displays: readonly DisplayOption[] = [];
  let appearanceRevision = INITIAL_SETTING_REVISION;
  let projectedAppearance: Pick<Appearance, "language" | "theme"> | null = null;
  let page: Page = DEFAULT_PAGE;
  let settingsCategory = DEFAULT_SETTINGS_CATEGORY;
  let visible = false;
  let revision = 0;
  let jobRevision = 0;
  const stream = createEventStream();
  const icons = createApplicationIcons(initialIcon, persistIcon);
  const unread = new Set<string>();
  const listeners = new Set<(snapshot: Snapshot) => void>();
  const reading = () => visible && page === LOG_PAGE;
  const snapshot = (): Snapshot => ({
    product: PRODUCT.name,
    presenceLabel: process.platform === DESKTOP_PLATFORMS.mac ? "ui.show_dock" : process.platform === DESKTOP_PLATFORMS.linux ? "ui.keep_minimized_window" : "ui.show_taskbar",
    version,
    appearance: { ...appearance },
    appearanceRevision,
    desktopSettings: desktopSettings?.snapshot() ?? defaultDesktopSettings(),
    displays,
    applicationIcon: icons.snapshot(),
    page,
    settingsCategory,
    unread: unread.size,
    revision,
    jobRevision,
    ...stream.read()
  });

  function publish() {
    revision += 1;
    if (reading()) unread.clear();
    const value = snapshot();

    for (const listener of listeners) listener(value);
    return value;
  }

  function append(message: Message<LogId | ErrorId>, level: Level = DEFAULT_LOG_LEVEL, diagnostic?: LogDiagnostic, source: LogSource = DEFAULT_LOG_SOURCE) {
    const entry = stream.append(message, level, diagnostic, source);
    if (!reading()) unread.add(entry.id);

    const retained = new Set(stream.read().logs.map(({ id }) => id));
    for (const id of unread) if (!retained.has(id)) unread.delete(id);
  }

  function log(message: Message<LogId | ErrorId>, level: Level = DEFAULT_LOG_LEVEL, diagnostic?: LogDiagnostic, source: LogSource = DEFAULT_LOG_SOURCE) {
    append(message, level, diagnostic, source);
    return publish();
  }

  desktopSettings?.setFailureReporter((key, error) => append({ id: error }, "warning", key));
  desktopSettings?.setOperationReporter((message) => append(message));

  return {
    snapshot,
    jobsChanged() {
      jobRevision += 1;
      return publish();
    },
    log,
    subscribe(listener: (value: Snapshot) => void) {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    desktopChanged: publish,
    setDisplays(value: readonly DisplayOption[]) {
      displays = value;
      return publish();
    },
    async setDesktopSetting(change: DesktopSettingChange) {
      if (!desktopSettings) throw new ApplicationFailure({ id: "error.desktop.unsupported" });

      await desktopSettings.update(change);
      return publish();
    },
    setAppearance({ expectedRevision, value }: AppearanceChange) {
      if (!isNonnegativeInteger(expectedRevision) || !isAppearance(value)) throw new ApplicationFailure({ id: "error.invalid.request" });
      if (expectedRevision !== appearanceRevision || appearanceRevision === Number.MAX_SAFE_INTEGER) throw new ApplicationFailure({ id: "error.settings.conflict" });
      if (sameAppearance(value, appearance)) return snapshot();
      if (appearance.showTaskbar && !value.showTaskbar && desktopSettings && (!desktopSettings.get("tray") || desktopSettings.snapshot().tray.application.effective !== true)) throw new ApplicationFailure({ id: "error.desktop.recovery" });

      persistAppearance?.(value);
      const changes = appearanceMessages(appearance, value, process.platform);
      appearance = { ...value };
      appearanceRevision += 1;
      for (const message of changes) append(message);

      return publish();
    },
    confirmAppearance(appliedRevision: number) {
      if (appliedRevision !== appearanceRevision) return snapshot();

      const { language, theme } = appearance;
      if (projectedAppearance?.language === language && projectedAppearance.theme === theme) return snapshot();

      if (projectedAppearance?.language !== language) append({
        id: "log.appearance.language.applied",
        params: { value: language, revision: appliedRevision }
      });
      if (projectedAppearance?.theme !== theme) append({
        id: "log.appearance.theme.applied",
        params: { value: theme, revision: appliedRevision }
      });
      projectedAppearance = { language, theme };
      return publish();
    },
    setApplicationIcon(command: IconCommand) {
      if (!icons.change(command)) return snapshot();

      const { selection, customRevision } = icons.snapshot();
      if (command.action === "select") append({
        id: "log.app.icon.selection.saved",
        params: { selection, revision: customRevision }
      });
      else {
        const animation = icons.preview()?.animation;
        append({
          id: "log.app.icon.edit.saved",
          params: { revision: customRevision, animated: String(Boolean(animation)), sidebar: String(animation?.playSidebar ?? false) }
        });
      }
      return publish();
    },
    iconPreview: icons.preview,
    applicationIconImage: icons.image,
    navigate(value: NavigationIntent) {
      if (!isNavigationIntent(value)) throw new ApplicationFailure({ id: "error.invalid.request" });

      const nextPage = typeof value === "string" ? value : value.page;
      const nextCategory = typeof value === "string" ? settingsCategory : value.category;
      if (page === nextPage && settingsCategory === nextCategory) return snapshot();

      const previousPage = page;
      const previousCategory = settingsCategory;
      page = nextPage;
      settingsCategory = nextCategory;
      append({
        id: "log.navigation.changed",
        params: { previousPage, previousCategory, page, category: settingsCategory }
      });

      return publish();
    },
    setVisible(value: boolean) {
      if (visible === value) return;

      visible = value;
      publish();
    }
  };
}

export type Application = ReturnType<typeof createApplication>;

export { createSettingApplication } from "./setting-application";
