/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { INITIAL_SEARCH_PREFERENCES } from "../../config/settings/operation/search";
import type { SearchChange, SearchHistoryChange } from "../../config/settings/operation/search";
import type { SearchSettings } from "./settings/search";
import { INITIAL_GLOBAL_SHORTCUT_SNAPSHOT, hasGlobalShortcutConflict } from "../../config/settings/operation/global-shortcut";
import type { GlobalShortcutChange } from "../../config/settings/operation/global-shortcut";
import type { GlobalShortcutSettings } from "./settings/global-shortcut";
import { INITIAL_SHORTCUT_SNAPSHOT, hasShortcutConflict } from "../../config/settings/operation/shortcuts";
import type { ShortcutChange } from "../../config/settings/operation/shortcuts";
import type { ShortcutSettings } from "./settings/shortcuts";
import { PRESENTATION_FIELDS } from "../../config/settings/interface/presentation";
import { presentationApplicationMessages, presentationLabel, presentationMessages, presentationValue } from "../../config/settings/interface/presentation-log";
import { SIDEBAR_FIELDS, sameSidebarField } from "../../config/settings/interface/sidebar";
import { sidebarApplicationMessages, sidebarLabel, sidebarMessages, sidebarValue } from "../../config/settings/interface/sidebar-log";
import { INTERFACE_FIELDS, isInterfaceObservation, sameInterfaceObservation } from "../../config/settings/interface/interface";
import type { InterfaceObservation } from "../../config/settings/interface/interface";
import { interfaceApplicationMessages, interfaceLabel, interfaceMessages, interfaceValue } from "../../config/settings/interface/interface-log";
import { randomUUID } from "node:crypto";
import { isPresetName, isThemeDefinition, isThemePresetCommand, sameThemeDefinition, themeDefinition } from "../../config/settings/theme/theme-presets";
import type { ThemeDefinition, ThemePresetCommand } from "../../config/settings/theme/theme-presets";
import { DESKTOP_PLATFORMS } from "../../config/app/desktop/platform";
import { PRODUCT } from "../../config/app/paths";
import { DEFAULT_APPEARANCE } from "../../config/settings/appearance/defaults";
import type { IconCommand, IconSnapshot } from "../../config/settings/image/application-icon";
import { createApplicationIcons } from "../icons/state";
import type { BackgroundGifSelection } from "../../config/settings/theme/theme-background";
import { DEFAULT_BACKGROUND_MODE } from "../../config/settings/theme/theme-background";
import { DEFAULT_THEME_VISUALS, sameThemeVisuals, THEME_VISUAL_KEYS } from "../../config/settings/theme/theme-visuals";
import { appearanceMessages, backgroundImageMessage, themeColorMessages, themeVisualMessages } from "../../config/settings/appearance/appearance-log";
import { INITIAL_SETTING_REVISION } from "../../config/settings/definition";
import type { AppearanceChange } from "../../config/settings/appearance/appearance-definition";
import { sameThemeSchedule } from "../../config/settings/theme/theme-schedule";
import type { ThemeSchedule } from "../../config/settings/theme/theme-schedule";
import { EMPTY_THEME_COLORS, sameThemeColors, THEME_COLOR_ROLES } from "../../config/settings/theme/theme-colors";
import { activeThemeColors, effectiveThemeBackground, effectiveThemeVisuals, isAppearanceProjection, resolveTheme } from "../../config/settings/theme/theme";
import type { AppearanceProjection } from "../../config/settings/theme/theme";
import { isAppearance, sameAppearance } from "../../config/settings/appearance/appearance";
import type { Appearance } from "../../config/settings/appearance/appearance";
import { DEFAULT_PAGE, LOG_PAGE } from "../../config/ui/navigation/navigation";
import { initialNavigation, navigationDestination } from "../../config/ui/navigation/navigation-pages";
import type { NavigationState } from "../../config/ui/navigation/navigation-pages";
import { isNavigationIntent } from "../../config/ui/navigation/navigation";
import { isNonnegativeInteger } from "../../config/shared/validation";
import { failureDiagnostic, translate } from "../../config/shared/messages/catalog";
import { ApplicationFailure, failureDetailOf } from "../../config/shared/messages/failure";
import type { NavigationIntent, Page } from "../../config/ui/navigation/navigation";
import type { Snapshot } from "../../config/ipc/contract";
import type { LogDiagnostic, LogSource } from "../../config/event-stream/entry";
import { DEFAULT_LOG_LEVEL } from "../../config/event-stream/logging";
import { DEFAULT_LOG_SOURCE } from "../../config/event-stream/entry";
import type { Level } from "../../config/event-stream/logging";
import type { ErrorId, LogId, Message } from "../../config/shared/messages/types";
import { defaultDesktopSettings } from "../../config/settings/desktop/desktop";
import { desktopLogSubject } from "../../config/settings/desktop/desktop-label";
import type { DesktopSettingChange } from "../../config/settings/desktop/desktop";
import type { DisplayOption } from "../../config/settings/desktop/window-geometry";
import type { DesktopSettings } from "./settings/desktop-settings";
import { INITIAL_UPDATE_SNAPSHOT } from "../../config/settings/updates/state";
import type { UpdatePreferenceChange } from "../../config/settings/updates/preferences";
import type { UpdateService } from "./updates/service";
import { createEventStream } from "../../event-stream/stream";

export function createApplication(version: string, initial: Appearance = DEFAULT_APPEARANCE, persistAppearance?: (value: Appearance) => void, initialIcon?: IconSnapshot, persistIcon?: (value: IconSnapshot) => void, desktopSettings?: DesktopSettings, systemDark: () => boolean = () => false, clock: () => Date = () => new Date(), readBackgroundGif?: (id: string) => BackgroundGifSelection | null, lastNavigation: NavigationState | null = null, updates?: UpdateService, shortcuts?: ShortcutSettings, globalShortcut?: GlobalShortcutSettings, search?: SearchSettings) {
  let appearance: Appearance = { ...initial };
  let displays: readonly DisplayOption[] = [];
  let appearanceRevision = INITIAL_SETTING_REVISION;
  let projectionRevision = INITIAL_SETTING_REVISION;
  let resolvedTheme = resolveTheme(appearance, systemDark(), clock());
  let projectedInterface: InterfaceObservation | null = null;
  let requestedSidebar: Appearance["sidebar"] | null = null;
  let appliedSidebar = { ...DEFAULT_APPEARANCE.sidebar };
  let requestedPresentation: Appearance["presentation"] | null = null;
  let requestedInterface: typeof appearance.typography | null = null;
  let projectedAppearance: AppearanceProjection | null = null;
  let projectedMode: Appearance["theme"] | null = null;
  let projectedPreset: string | null = null;
  let projectedSchedule: ThemeSchedule | null = null;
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
  const reading = () => visible && page === LOG_PAGE;
  const snapshot = (): Snapshot => ({
    search: search?.snapshot() ?? INITIAL_SEARCH_PREFERENCES,
    globalShortcut: globalShortcut?.snapshot() ?? INITIAL_GLOBAL_SHORTCUT_SNAPSHOT,
    shortcuts: shortcuts?.snapshot() ?? INITIAL_SHORTCUT_SNAPSHOT,
    updates: updates?.snapshot() ?? INITIAL_UPDATE_SNAPSHOT,
    product: PRODUCT.name,
    presenceLabel: process.platform === DESKTOP_PLATFORMS.mac ? "ui.show_dock" : process.platform === DESKTOP_PLATFORMS.linux ? "ui.keep_minimized_window" : "ui.show_taskbar",
    version,
    appearance: { ...appearance },
    appearanceRevision,
    projectionRevision,
    resolvedTheme,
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

  function refreshResolvedTheme() {
    const next = resolveTheme(appearance, systemDark(), clock());
    if (next === resolvedTheme) return;

    resolvedTheme = next;
    projectionRevision += 1;
    return publish();
  }

  desktopSettings?.setFailureReporter((key, error, detail) => append({
    id: "log.desktop.failed",
    params: { setting: desktopLogSubject(key) }
  }, "warning", failureDiagnostic(appearance.language, { id: error }, detail)));
  desktopSettings?.setOperationReporter((message) => append(message));

  function setAppearance({ expectedRevision, value }: AppearanceChange, operation?: Message<LogId>) {
    if (!isNonnegativeInteger(expectedRevision) || !isAppearance(value)) throw new ApplicationFailure({ id: "error.invalid.request" });
    if (expectedRevision !== appearanceRevision || appearanceRevision === Number.MAX_SAFE_INTEGER) throw new ApplicationFailure({ id: "error.settings.conflict" });
    const selected = value.themePresets.entries.find(({ id }) => id === value.themePresets.selected);
    if (selected && !sameThemeDefinition(selected.definition, themeDefinition(value))) value = {
      ...value,
      themePresets: { ...value.themePresets, selected: null }
    };
    if (sameAppearance(value, appearance)) return snapshot();
    if (appearance.showTaskbar && !value.showTaskbar && desktopSettings && (!desktopSettings.get("tray") || desktopSettings.snapshot().tray.application.effective !== true)) throw new ApplicationFailure({ id: "error.desktop.recovery" });

    const gif = value.backgroundImage !== null && value.backgroundImage !== appearance.backgroundImage ? readBackgroundGif?.(value.backgroundImage) ?? null : null;
    const changes = [...appearanceMessages(appearance, value, process.platform, gif), ...interfaceMessages(appearance.typography, value.typography), ...sidebarMessages(appearance.sidebar, value.sidebar), ...presentationMessages(appearance.presentation, value.presentation)];

    persistAppearance?.(value);
    appearance = { ...value };
    appearanceRevision += 1;
    projectionRevision += 1;
    resolvedTheme = resolveTheme(appearance, systemDark(), clock());
    for (const message of changes) append(message);
    if (operation) append(operation);

    return publish();
  }

  return {
    snapshot,
    updatesChanged: publish,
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
        append({ id: "log.shortcuts.global.failed" }, "error", failureDiagnostic(appearance.language, reason, failureDetailOf(error)));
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
    setAppearance,
    changeThemePreset(command: ThemePresetCommand) {
      if (!isThemePresetCommand(command)) throw new ApplicationFailure({ id: "error.invalid.request" });
      const { expectedRevision, action } = command;
      if (expectedRevision !== appearanceRevision) throw new ApplicationFailure({ id: "error.settings.conflict" });

      const library = appearance.themePresets;
      const selected = "id" in command ? library.entries.find(({ id }) => id === command.id) : undefined;
      if (action !== "save" && !selected) throw new ApplicationFailure({ id: "error.theme.preset.missing" });
      let next: Appearance;
      if (action === "save" || action === "duplicate") {
        const preset = { id: randomUUID(), name: command.name, definition: structuredClone(selected?.definition ?? themeDefinition(appearance)) };
        next = {
          ...appearance,
          themePresets: {
            ...library,
            entries: [...library.entries, preset]
          }
        };
      } else if (action === "rename" && selected) {
        next = {
          ...appearance,
          themePresets: { ...library, entries: library.entries.map((preset) => preset.id === selected.id ? { ...preset, name: command.name } : preset) }
        };
      } else if (action === "apply" && selected) {
        next = {
          ...appearance,
          ...structuredClone(selected.definition),
          themePresets: { ...library, selected: selected.id }
        };
      } else if (action === "delete" && selected) {
        next = {
          ...appearance,
          themePresets: { selected: library.selected === selected.id ? null : library.selected, entries: library.entries.filter(({ id }) => id !== selected.id) }
        };
      } else throw new ApplicationFailure({ id: "error.invalid.request" });

      return setAppearance({ expectedRevision, value: next }, { id: `log.theme.preset.${action}` });
    },
    importThemePreset(expectedRevision: number, id: string | null, name: string, definition: ThemeDefinition) {
      if (expectedRevision !== appearanceRevision) throw new ApplicationFailure({ id: "error.settings.conflict" });
      if (!isPresetName(name) || !isThemeDefinition(definition)) throw new ApplicationFailure({ id: "error.theme.transfer.invalid" });
      const library = appearance.themePresets;
      if (id !== null && !library.entries.some((preset) => preset.id === id)) throw new ApplicationFailure({ id: "error.theme.preset.missing" });

      const preset = { id: id ?? randomUUID(), name, definition: structuredClone(definition) };
      const entries = id === null ? [...library.entries, preset] : library.entries.map((entry) => entry.id === id ? preset : entry);
      const next = {
        ...appearance,
        themePresets: { ...library, entries }
      };
      if (sameAppearance(next, appearance)) return log({ id: "log.theme.transfer.unchanged" });
      return setAppearance({ expectedRevision, value: next }, { id: id === null ? "log.theme.transfer.imported" : "log.theme.transfer.replaced" });
    },
    refreshScheduledTheme() {
      if (appearance.theme === "scheduled") refreshResolvedTheme();
    },
    refreshTheme() {
      return refreshResolvedTheme() ?? snapshot();
    },
    confirmInterface(observed: InterfaceObservation) {
      if (!isInterfaceObservation(observed)) throw new ApplicationFailure({ id: "error.invalid.request" });
      if (observed.revision !== appearanceRevision) return snapshot();
      if (projectedInterface && sameInterfaceObservation(projectedInterface, observed)) return snapshot();

      const logRevision = stream.revision;
      const expected = appearance.typography;
      for (const key of INTERFACE_FIELDS) {
        if (observed.values[key] === expected[key]) continue;
        if (requestedInterface?.[key] === expected[key] && projectedInterface?.values[key] === observed.values[key]) continue;

        const value = observed.values[key];
        const detail = translate(appearance.language, {
          id: "diagnostic.appearance.projection",
          params: { expected: translate(appearance.language, interfaceValue(key, expected[key])), observed: value === null ? translate(appearance.language, { id: "diagnostic.interface.unavailable" }) : translate(appearance.language, interfaceValue(key, value)) }
        });
        append({
          id: "log.interface.failed",
          params: { setting: interfaceLabel(key) }
        }, "warning", detail, "renderer");
      }

      for (const message of interfaceApplicationMessages(expected, observed, projectedInterface)) append(message);
      const presentation = appearance.presentation;
      for (const key of PRESENTATION_FIELDS) {
        if (observed.presentation[key] === presentation[key]) continue;
        if (requestedPresentation?.[key] === presentation[key] && projectedInterface?.presentation[key] === observed.presentation[key]) continue;

        const value = observed.presentation[key];
        const detail = translate(appearance.language, {
          id: "diagnostic.appearance.projection",
          params: { expected: translate(appearance.language, presentationValue(key, presentation[key])), observed: value === null ? translate(appearance.language, { id: "diagnostic.interface.unavailable" }) : translate(appearance.language, presentationValue(key, value)) }
        });
        append({
          id: "log.interface.failed",
          params: { setting: presentationLabel(key) }
        }, "warning", detail, "renderer");
      }
      for (const message of presentationApplicationMessages(presentation, observed.presentation, projectedInterface?.presentation ?? null)) append(message);
      requestedPresentation = presentation;

      const sidebar = appearance.sidebar;
      for (const field of SIDEBAR_FIELDS) {
        if (observed.sidebar[field] !== false || (requestedSidebar && sameSidebarField(requestedSidebar, sidebar, field) && projectedInterface?.sidebar[field] === false)) continue;

        const detail = translate(appearance.language, {
          id: "diagnostic.appearance.projection",
          params: { expected: translate(appearance.language, sidebarValue(field, sidebar)), observed: translate(appearance.language, { id: "diagnostic.interface.unavailable" }) }
        });
        append({
          id: "log.interface.failed",
          params: { setting: sidebarLabel(field) }
        }, "warning", detail, "renderer");
      }

      for (const message of sidebarApplicationMessages(sidebar, observed.sidebar, appliedSidebar, projectedInterface?.sidebar ?? null)) append(message);
      for (const field of SIDEBAR_FIELDS) {
        if (observed.sidebar[field] !== false && observed.sidebar[field] !== null) appliedSidebar = { ...appliedSidebar, [field]: sidebar[field] };
      }
      requestedSidebar = sidebar;
      projectedInterface = observed;
      requestedInterface = expected;
      return stream.revision === logRevision ? snapshot() : publish();
    },
    confirmAppearance(observed: AppearanceProjection) {
      if (!isAppearanceProjection(observed)) throw new ApplicationFailure({ id: "error.invalid.request" });
      if (observed.revision !== projectionRevision) return snapshot();

      const { language } = appearance;
      const expectedColors = activeThemeColors(appearance, resolvedTheme);
      const expectedVisuals = effectiveThemeVisuals(appearance);
      const expectedBackground = effectiveThemeBackground(appearance);
      if (observed.highContrast !== appearance.highContrast || observed.language !== language || observed.theme !== resolvedTheme || !sameThemeColors(observed.colors, expectedColors) || !sameThemeVisuals(observed.visuals, expectedVisuals) || observed.backgroundImage !== expectedBackground || observed.backgroundMode !== appearance.backgroundMode) {
        const detail: string[] = [];
        const difference = (expected: string, actual: string) => translate(language, {
          id: "diagnostic.appearance.projection",
          params: { expected, observed: actual }
        });
        if (observed.language !== language) detail.push(difference(translate(language, { id: `ui.language.${language}` }), translate(language, { id: `ui.language.${observed.language}` })));
        if (observed.theme !== resolvedTheme) detail.push(difference(translate(language, { id: `ui.theme.${resolvedTheme}` }), translate(language, { id: `ui.theme.${observed.theme}` })));
        if (observed.highContrast !== appearance.highContrast) detail.push(translate(language, { id: "diagnostic.theme.contrast.mismatch" }));
        for (const role of THEME_COLOR_ROLES) {
          if (expectedColors[role]?.toLowerCase() === observed.colors[role]?.toLowerCase()) continue;
          const label = translate(language, { id: `ui.theme.color.${role}` });
          const inherited = translate(language, { id: "ui.theme.color.inherit" });
          detail.push(difference(`${label} ${expectedColors[role] ?? inherited}`, `${label} ${observed.colors[role] ?? inherited}`));
        }
        for (const key of THEME_VISUAL_KEYS) {
          if (observed.visuals[key] === expectedVisuals[key]) continue;
          const label = translate(language, { id: `ui.theme.visual.${key}` });
          detail.push(difference(`${label} ${expectedVisuals[key]}%`, `${label} ${observed.visuals[key]}%`));
        }
        if (observed.backgroundImage !== expectedBackground) detail.push(translate(language, { id: "diagnostic.theme.background.mismatch" }));
        if (observed.backgroundMode === null) detail.push(translate(language, { id: "diagnostic.theme.background.mode.unobserved" }));
        else if (observed.backgroundMode !== appearance.backgroundMode) detail.push(difference(translate(language, { id: `ui.theme.background.mode.${appearance.backgroundMode}` }), translate(language, { id: `ui.theme.background.mode.${observed.backgroundMode}` })));
        throw new ApplicationFailure({ id: "error.appearance.projection" }, detail.join("\n"));
      }
      if (projectedAppearance?.revision === projectionRevision) return snapshot();

      const backgroundChanged = (projectedAppearance?.backgroundImage ?? null) !== observed.backgroundImage;
      const gif = backgroundChanged && observed.backgroundImage !== null ? readBackgroundGif?.(observed.backgroundImage) ?? null : null;

      if (projectedAppearance?.language !== language) append({ id: `log.appearance.language.applied.${language}` });
      if (projectedAppearance?.theme !== resolvedTheme || (projectedMode !== appearance.theme && (appearance.theme === "dark" || appearance.theme === "light"))) append({ id: `log.appearance.theme.applied.${resolvedTheme}` });

      if (appearance.theme === "system" && projectedMode !== "system") append({ id: "log.appearance.theme.system.applied" });

      if (appearance.theme === "scheduled" && (projectedMode !== "scheduled" || !projectedSchedule || !sameThemeSchedule(projectedSchedule, appearance.themeSchedule))) append({ id: "log.appearance.theme.scheduled.applied" });

      if (appearance.theme === "custom" && projectedMode !== "custom") append({ id: "log.appearance.theme.custom.applied" });

      if (appearance.theme === "custom" && !appearance.highContrast) {
        for (const message of themeColorMessages(projectedMode === "custom" && !projectedAppearance?.highContrast ? projectedAppearance?.colors ?? EMPTY_THEME_COLORS : EMPTY_THEME_COLORS, observed.colors, "applied")) append(message);
      }

      if ((projectedAppearance?.highContrast ?? false) !== observed.highContrast) append({ id: `log.appearance.contrast.${observed.highContrast ? "enabled" : "disabled"}.applied` });

      if (!observed.highContrast) {
        const previousVisuals = projectedAppearance?.visuals ?? DEFAULT_THEME_VISUALS;
        const applicable = observed.backgroundImage === null ? { ...observed.visuals, backgroundBrightness: previousVisuals.backgroundBrightness, backgroundBlur: previousVisuals.backgroundBlur } : observed.visuals;
        for (const message of themeVisualMessages(previousVisuals, applicable, "applied")) append(message);

        if (backgroundChanged) append(observed.backgroundImage === null ? { id: "log.appearance.background.cleared" } : backgroundImageMessage(gif, "applied"));
        if (observed.backgroundImage !== null && ((projectedAppearance?.backgroundMode ?? DEFAULT_BACKGROUND_MODE) !== observed.backgroundMode || projectedAppearance?.backgroundImage === null)) append({ id: `log.appearance.background.mode.${appearance.backgroundMode}.applied` });
      }

      if (appearance.themePresets.selected !== null && appearance.themePresets.selected !== projectedPreset) append({ id: "log.theme.preset.applied" });
      projectedPreset = appearance.themePresets.selected;
      projectedSchedule = appearance.theme === "scheduled" ? appearance.themeSchedule : null;
      projectedMode = appearance.theme;
      projectedAppearance = observed;
      return publish();
    },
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
