/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { presentationMessages } from "../../../../config/settings/interface/presentation-log";
import { sidebarMessages } from "../../../../config/settings/interface/sidebar-log";
import type { InterfaceObservation } from "../../../../config/settings/interface/interface";
import { interfaceMessages } from "../../../../config/settings/interface/interface-log";
import { randomUUID } from "node:crypto";
import { isPresetName, isThemeDefinition, isThemePresetCommand, sameThemeDefinition, themeDefinition } from "../../../../config/settings/theme/theme-presets";
import type { ThemeDefinition, ThemePresetCommand } from "../../../../config/settings/theme/theme-presets";
import type { BackgroundGifSelection } from "../../../../config/settings/theme/theme-background";
import { appearanceMessages } from "../../../../config/settings/appearance/appearance-log";
import { INITIAL_SETTING_REVISION } from "../../../../config/settings/definition";
import type { AppearanceChange } from "../../../../config/settings/appearance/appearance-definition";
import { resolveTheme } from "../../../../config/settings/theme/theme";
import type { AppearanceProjection } from "../../../../config/settings/theme/theme";
import { isAppearance, sameAppearance } from "../../../../config/settings/appearance/appearance";
import type { Appearance } from "../../../../config/settings/appearance/appearance";
import { isNonnegativeInteger } from "../../../../config/shared/validation";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";
import type { Snapshot } from "../../../../config/ipc/schemas/contract";
import type { LogId, Message } from "../../../../config/shared/messages/types";
import type { DesktopSettings } from "../desktop-settings";
import type { LogAppender } from "../../../../config/event-stream/entry";
import { createInterfaceObservation } from "./interface-observation";
import { createThemeObservation } from "./theme-observation";

export function createAppearanceSettings(initial: Appearance, persistAppearance: ((value: Appearance) => void) | undefined, desktopSettings: DesktopSettings | undefined, systemDark: () => boolean, clock: () => Date, readBackgroundGif: ((id: string) => BackgroundGifSelection | null) | undefined, append: LogAppender, snapshot: () => Snapshot, publish: () => Snapshot, log: (message: Message<LogId>) => Snapshot, logRevision: () => number) {
  let appearance: Appearance = { ...initial };
  let appearanceRevision = INITIAL_SETTING_REVISION;
  let projectionRevision = INITIAL_SETTING_REVISION;
  let resolvedTheme = resolveTheme(appearance, systemDark(), clock());
  const observeInterface = createInterfaceObservation(append, logRevision);
  const observeTheme = createThemeObservation(append, readBackgroundGif);

  function refreshResolvedTheme() {
    const next = resolveTheme(appearance, systemDark(), clock());
    if (next === resolvedTheme) return;

    resolvedTheme = next;
    projectionRevision += 1;
    return publish();
  }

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

  function changeThemePreset(command: ThemePresetCommand) {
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
  }

  function importThemePreset(expectedRevision: number, id: string | null, name: string, definition: ThemeDefinition) {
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
  }

  function refreshScheduledTheme() {
    if (appearance.theme === "scheduled") refreshResolvedTheme();
  }

  function refreshTheme() {
    return refreshResolvedTheme() ?? snapshot();
  }

  return {
    read: () => ({
      appearance: { ...appearance },
      appearanceRevision,
      projectionRevision,
      resolvedTheme
    }),
    setAppearance,
    changeThemePreset,
    importThemePreset,
    refreshScheduledTheme,
    refreshTheme,
    confirmInterface(observed: InterfaceObservation) {
      return observeInterface(appearance, appearanceRevision, observed) ? publish() : snapshot();
    },
    confirmAppearance(observed: AppearanceProjection) {
      return observeTheme(appearance, resolvedTheme, projectionRevision, observed) ? publish() : snapshot();
    }
  };
}
