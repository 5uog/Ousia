/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { INITIAL_SOUND, soundPlayback } from "../../config/settings/notifications/sound";
import type { SoundChange, SoundKind, SoundPlayback } from "../../config/settings/notifications/sound";
import type { SoundSettings } from "./settings/sound";
import { INITIAL_BADGE } from "../../config/settings/notifications/badge";
import type { BadgeChange, BadgeSnapshot } from "../../config/settings/notifications/badge";
import type { BadgeSettings } from "./settings/badge";
import { INITIAL_NOTIFICATIONS } from "../../config/settings/notifications/desktop";
import type { NotificationChange } from "../../config/settings/notifications/desktop";
import type { NotificationSettings } from "./settings/notifications";
import { INITIAL_REGIONAL } from "../../config/settings/regional/preferences";
import type { RegionalChange } from "../../config/settings/regional/preferences";
import type { RegionalSettings } from "./settings/regional";
import { INITIAL_SEARCH_PREFERENCES } from "../../config/settings/operation/search";
import type { SearchChange, SearchHistoryChange } from "../../config/settings/operation/search";
import type { SearchSettings } from "./settings/search";
import { INITIAL_GLOBAL_SHORTCUT_SNAPSHOT, hasGlobalShortcutConflict } from "../../config/settings/operation/global-shortcut";
import type { GlobalShortcutChange } from "../../config/settings/operation/global-shortcut";
import type { GlobalShortcutSettings } from "./settings/global-shortcut";
import { INITIAL_SHORTCUT_SNAPSHOT, hasShortcutConflict } from "../../config/settings/operation/shortcuts";
import type { ShortcutChange } from "../../config/settings/operation/shortcuts";
import type { ShortcutSettings } from "./settings/shortcuts";
import { DESKTOP_PLATFORMS } from "../../config/app/desktop/platform";
import { PRODUCT } from "../../config/app/paths";
import { DEFAULT_APPEARANCE } from "../../config/settings/appearance/defaults";
import type { IconCommand, IconSnapshot } from "../../config/settings/image/application-icon";
import { createApplicationIcons } from "../icons/state";
import type { BackgroundGifSelection } from "../../config/settings/theme/theme-background";
import { INITIAL_SETTING_REVISION } from "../../config/settings/definition";
import type { Appearance } from "../../config/settings/appearance/appearance";
import { DEFAULT_PAGE, LOG_PAGE } from "../../config/ui/navigation/navigation";
import { initialNavigation, navigationDestination } from "../../config/ui/navigation/navigation-pages";
import type { NavigationState } from "../../config/ui/navigation/navigation-pages";
import { isNavigationIntent } from "../../config/ui/navigation/navigation";
import { failureDiagnostic } from "../../config/shared/messages/catalog";
import { ApplicationFailure, failureDetailOf } from "../../config/shared/messages/failure";
import type { NavigationIntent, Page } from "../../config/ui/navigation/navigation";
import type { Snapshot } from "../../config/ipc/contract";
import type { LogDiagnostic, LogSource } from "../../config/event-stream/entry";
import { DEFAULT_LOG_LEVEL } from "../../config/event-stream/logging";
import { DEFAULT_LOG_SOURCE } from "../../config/event-stream/entry";
import type { Level } from "../../config/event-stream/logging";
import type { ErrorId, LogId, Message } from "../../config/shared/messages/types";
import { desktopLogSubject } from "../../config/settings/desktop/desktop-label";
import { defaultDesktopSettings } from "../../config/settings/desktop/desktop";
import type { DesktopSettingChange } from "../../config/settings/desktop/desktop";
import type { DisplayOption } from "../../config/settings/desktop/window-geometry";
import type { DesktopSettings } from "./settings/desktop-settings";
import { INITIAL_UPDATE_SNAPSHOT } from "../../config/settings/updates/state";
import type { UpdatePreferenceChange } from "../../config/settings/updates/preferences";
import type { UpdateService } from "./updates/service";
import { createEventStream } from "../../event-stream/stream";
import type { LicenceAcceptance } from "./licensing";
import { createAppearanceSettings } from "./settings/appearance/settings";

export function createApplication(version: string, initial: Appearance = DEFAULT_APPEARANCE, persistAppearance?: (value: Appearance) => void, initialIcon?: IconSnapshot, persistIcon?: (value: IconSnapshot) => void, desktopSettings?: DesktopSettings, systemDark: () => boolean = () => false, clock: () => Date = () => new Date(), readBackgroundGif?: (id: string) => BackgroundGifSelection | null, lastNavigation: NavigationState | null = null, updates?: UpdateService, shortcuts?: ShortcutSettings, globalShortcut?: GlobalShortcutSettings, search?: SearchSettings, regional?: RegionalSettings, licence?: LicenceAcceptance, notifications?: NotificationSettings, badge?: BadgeSettings, sound?: SoundSettings) {
  let displays: readonly DisplayOption[] = [];
  const startupPreference = desktopSettings?.snapshot().startupPage.record;
  const restorePreference = desktopSettings?.snapshot().restorePage.record;
  const restorePage = desktopSettings?.get("restorePage") ?? false;
  const startup = (restorePage ? lastNavigation : null) ?? initialNavigation(desktopSettings?.get("startupPage") ?? DEFAULT_PAGE);
  let page: Page = startup.page;
  let settingsCategory = startup.category;
  let startupConfirmed = false;
  let visible = false;
  let revision = 0;
  let jobRevision = 0;
  const stream = createEventStream();
  const icons = createApplicationIcons(initialIcon, persistIcon);
  const unread = new Set<string>();
  const listeners = new Set<(snapshot: Snapshot) => void>();
  const soundListeners = new Set<(value: SoundPlayback) => void>();
  const reading = () => visible && page === LOG_PAGE;
  const appearanceState = createAppearanceSettings(initial, persistAppearance, desktopSettings, systemDark, clock, readBackgroundGif, append, () => snapshot(), publish, log, () => stream.revision);

  function unreadCount(logs: Snapshot["logs"], preferences: BadgeSnapshot["value"]): number {
    if (!preferences.visible) return 0;

    return logs.filter((entry) => unread.has(entry.id) && preferences.levels.includes(entry.level)).length;
  }

  const snapshot = (): Snapshot => {
    const events = stream.read();
    const badgeState = badge?.snapshot() ?? INITIAL_BADGE;

    return {
      product: PRODUCT.name,
      presenceLabel: process.platform === DESKTOP_PLATFORMS.mac ? "ui.show_dock" : process.platform === DESKTOP_PLATFORMS.linux ? "ui.keep_minimized_window" : "ui.show_taskbar",
      version,
      licenceRequired: licence?.pending() ?? false,

      ...appearanceState.read(),
      desktopSettings: desktopSettings?.snapshot() ?? defaultDesktopSettings(),
      displays,
      applicationIcon: icons.snapshot(),

      badge: badgeState,
      notifications: notifications?.snapshot() ?? INITIAL_NOTIFICATIONS,
      sound: sound?.snapshot() ?? INITIAL_SOUND,
      regional: regional?.snapshot() ?? INITIAL_REGIONAL,
      search: search?.snapshot() ?? INITIAL_SEARCH_PREFERENCES,
      globalShortcut: globalShortcut?.snapshot() ?? INITIAL_GLOBAL_SHORTCUT_SNAPSHOT,
      shortcuts: shortcuts?.snapshot() ?? INITIAL_SHORTCUT_SNAPSHOT,
      updates: updates?.snapshot() ?? INITIAL_UPDATE_SNAPSHOT,

      page,
      settingsCategory,
      unread: unreadCount(events.logs, badgeState.value),
      revision,
      jobRevision,
      ...events
    };
  };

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

  desktopSettings?.setFailureReporter((key, error, detail) => append({
    id: "log.desktop.failed",
    params: { setting: desktopLogSubject(key) }
  }, "warning", failureDiagnostic(appearanceState.read().appearance.language, { id: error }, detail)));
  desktopSettings?.setOperationReporter((message) => append(message));

  return {
    snapshot,
    updatesChanged: publish,
    clearRegionalObservation() {
      if (regional?.clearObservation()) publish();
    },
    observeRegional(revision: number) {
      const messages = regional?.observe(revision);
      if (!messages) return snapshot();

      for (const message of messages) append(message);
      return publish();
    },
    changeBadge(change: BadgeChange) {
      if (!badge) throw new ApplicationFailure({ id: "error.request.failed" });

      const messages = badge.change(change);
      if (!messages.length) return snapshot();

      for (const message of messages) append(message);
      return publish();
    },
    playSound(kind: SoundKind) {
      const playback = soundPlayback(sound?.snapshot().value ?? INITIAL_SOUND.value, kind);
      if (!playback) return;

      for (const listener of soundListeners) {
        try {
          listener(playback);
        } catch (error) {
          append({ id: "log.notifications.sound.failed" }, "warning", failureDetailOf(error), "ipc");
          try {
            publish();
          } catch {
            // A failed Renderer delivery must not alter the originating operation. The diagnostic is retained in the stream.
          }
        }
      }
    },
    subscribeSound(listener: (value: SoundPlayback) => void) {
      soundListeners.add(listener);

      return () => {
        soundListeners.delete(listener);
      };
    },
    changeSound(change: SoundChange) {
      if (!sound) throw new ApplicationFailure({ id: "error.request.failed" });

      const messages = sound.change(change);
      if (!messages.length) return snapshot();

      for (const message of messages) append(message);
      return publish();
    },
    changeNotifications(change: NotificationChange) {
      if (!notifications) throw new ApplicationFailure({ id: "error.request.failed" });

      const messages = notifications.change(change);
      if (!messages.length) return snapshot();

      for (const message of messages) append(message);
      return publish();
    },
    changeRegional(change: RegionalChange) {
      if (!regional) throw new ApplicationFailure({ id: "error.request.failed" });

      const message = regional.change(change);
      if (!message) return snapshot();

      append(message);
      return publish();
    },
    clearSearchObservation() {
      if (search?.clearObservation()) publish();
    },
    observeSearch(revision: number) {
      const observation = search?.observe(revision);
      if (!observation?.changed) return snapshot();

      if (observation.applied) append({ id: "log.search.preferences.applied" });
      return publish();
    },
    changeSearchHistory(change: SearchHistoryChange) {
      if (!search) throw new ApplicationFailure({ id: "error.request.failed" });
      if (!search.history(change)) return snapshot();

      if (change.query === null) append({ id: "log.search.history.cleared" });
      return publish();
    },
    changeSearch(change: SearchChange) {
      if (!search) throw new ApplicationFailure({ id: "error.request.failed" });

      const messages = search.change(change);
      if (!messages.length) return snapshot();

      for (const message of messages) append(message);
      return publish();
    },
    changeShortcut(change: ShortcutChange) {
      if (!shortcuts) throw new ApplicationFailure({ id: "error.request.failed" });

      if (change.value !== null && globalShortcut && hasGlobalShortcutConflict(globalShortcut.snapshot(), change.value)) throw new ApplicationFailure({ id: "error.shortcuts.conflict" });

      const message = shortcuts.change(change);
      if (!message) return snapshot();

      append(message);
      return publish();
    },
    connectGlobalShortcut(reveal: () => void) {
      if (!globalShortcut) return;

      try {
        const message = globalShortcut.connect(reveal, (value) => {
          if (!shortcuts) return false;

          const { record, reserved } = shortcuts.snapshot();
          return hasShortcutConflict(record.value, value, reserved);
        });
        if (message) append(message);
      } catch (error) {
        const reason = error instanceof ApplicationFailure ? error.error : { id: "error.shortcuts.global.registration" } as const;
        append({ id: "log.shortcuts.global.failed" }, "error", failureDiagnostic(appearanceState.read().appearance.language, reason, failureDetailOf(error)));
      }

      publish();
    },
    changeGlobalShortcut(change: GlobalShortcutChange) {
      if (!globalShortcut) throw new ApplicationFailure({ id: "error.shortcuts.global.registration" });

      const messages = globalShortcut.change(change);
      if (!messages.length) return snapshot();

      for (const message of messages) append(message);
      return publish();
    },
    disposeGlobalShortcut() {
      globalShortcut?.dispose();
    },
    clearShortcutObservation() {
      if (shortcuts?.clearObservation()) publish();
    },
    observeShortcuts(revision: number) {
      if (!shortcuts?.observe(revision)) return snapshot();

      if (revision !== INITIAL_SETTING_REVISION) append({ id: "log.shortcuts.applied" });
      return publish();
    },
    setUpdatePreferences(value: UpdatePreferenceChange) {
      if (!updates) throw new ApplicationFailure({ id: "error.updates.unavailable" });

      updates.setPreferences(value);
      return snapshot();
    },
    async checkUpdates() {
      if (!updates) throw new ApplicationFailure({ id: "error.updates.unavailable" });

      await updates.check();
      return snapshot();
    },
    async openUpdateRelease() {
      if (!updates) throw new ApplicationFailure({ id: "error.updates.unavailable" });

      await updates.openRelease();
      return true;
    },
    cancelUpdateDownload() {
      return updates?.cancelDownload() ?? false;
    },
    revealUpdateDownload() {
      if (!updates) throw new ApplicationFailure({ id: "error.updates.unavailable" });

      return updates.revealDownload();
    },
    cancelUpdateApplication() {
      return updates?.cancelApplication() ?? false;
    },
    beginUpdateRestart() {
      return updates?.beginRestart() ?? false;
    },
    beginUpdateShutdown(allowUpdate: boolean) {
      updates?.beginShutdown(allowUpdate);
    },
    prepareUpdateRestart(shutdownFailure?: unknown, restart = true) {
      return updates?.prepareRestart(shutdownFailure, restart) ?? null;
    },
    showReleaseNotes() {
      if (!updates) throw new ApplicationFailure({ id: "error.updates.unavailable" });

      updates.showNotes();
      return snapshot();
    },
    acknowledgeReleaseNotes(version: string) {
      return updates?.acknowledgeNotes(version) ?? false;
    },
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
    confirmStartupNavigation(observed: NavigationState) {
      if (startupConfirmed) return;
      const matches = observed.page === startup.page && observed.category === startup.category;
      if (!matches) throw new ApplicationFailure({ id: "error.desktop.apply" });

      startupConfirmed = true;

      if (!restorePage || lastNavigation === null) desktopSettings?.recordEffective("startupPage", startupPreference?.value ?? navigationDestination(observed), undefined, startupPreference?.revision);
      desktopSettings?.recordEffective("restorePage", restorePage, undefined, restorePreference?.revision);
      publish();
    },
    setDisplays(value: readonly DisplayOption[]) {
      displays = value;
      return publish();
    },
    async setDesktopSetting(change: DesktopSettingChange) {
      if (!desktopSettings) throw new ApplicationFailure({ id: "error.desktop.unsupported" });

      await desktopSettings.update(change);
      return publish();
    },
    setAppearance: appearanceState.setAppearance,
    changeThemePreset: appearanceState.changeThemePreset,
    importThemePreset: appearanceState.importThemePreset,
    refreshScheduledTheme: appearanceState.refreshScheduledTheme,
    refreshTheme: appearanceState.refreshTheme,
    confirmInterface: appearanceState.confirmInterface,
    confirmAppearance: appearanceState.confirmAppearance,
    setApplicationIcon(command: IconCommand) {
      if (!icons.change(command)) return snapshot();

      if (command.action === "select") append({ id: `log.app.icon.selection.saved.${icons.snapshot().selection}` });
      else {
        const animation = icons.preview()?.animation;
        const id = animation ? animation.playSidebar ? "log.app.icon.edit.saved.gif.sidebar.enabled" : "log.app.icon.edit.saved.gif.sidebar.disabled" : "log.app.icon.edit.saved.static";
        append({ id });
      }

      return publish();
    },
    iconPreview: icons.preview,
    applicationIconImage: icons.image,
    navigate(value: NavigationIntent) {
      if (!isNavigationIntent(value)) throw new ApplicationFailure({ id: "error.invalid.request" });

      if (typeof value !== "string" && value.observed && page !== value.page) return snapshot();

      const nextPage = typeof value === "string" ? value : value.page;
      const nextCategory = typeof value === "string" ? settingsCategory : value.category;
      if (page === nextPage && settingsCategory === nextCategory) return snapshot();

      page = nextPage;
      settingsCategory = nextCategory;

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

export { createSettingApplication } from "./settings/setting-application";
