/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { createRequire } from "node:module";
import { compileSources } from "../../electron/helpers/compile.mjs";

const root = compileSources(["config", "constants", "helpers", "storage", "app/startup/settings", "ui/client"]);
const load = createRequire(import.meta.url);

export const shortcutModules = Object.freeze({ keys: "src/config/settings/operation/shortcut-key.js", settings: "src/config/settings/operation/shortcuts.js", globalSettings: "src/config/settings/operation/global-shortcut.js", service: "src/app/startup/settings/shortcuts.js", storage: "src/storage/settings/values.js", database: "src/storage/database/connection.js", catalog: "src/config/shared/messages/catalog.js", failures: "src/config/shared/messages/failure.js", validation: "src/config/ipc/schemas/validation.js", ipc: "src/constants/ipc.js", dispatch: "src/ui/client/interaction/shortcut-dispatch.js", navigation: "src/config/ui/navigation/navigation.js", interaction: "src/config/ui/interaction/shortcuts.js", definition: "src/config/settings/definition.js", platform: "src/constants/desktop-platform.js", appearance: "src/config/settings/appearance/appearance.js" });
export const shortcutDatabase = join(root, "keyboard-shortcuts.sqlite3");

export function loadShortcutFixture(module) {
  return load(join(root, module));
}

const { ApplicationFailure } = loadShortcutFixture(shortcutModules.failures);

export const errorId = (id) => (error) => error instanceof ApplicationFailure && error.error.id === id;

export const shortcutsCases = {
  shortcutsKeys: {
    unorderedModifierBinding: "shift+ctrl+a",
    normalizedModifierBinding: /** @type {const} */ ("Control+Shift+A"),
    duplicateModifierBinding: "ctrl+control+a",
    lowercaseKeyBinding: "a",
    normalizedLetterBinding: /** @type {const} */ ("A"),
    highestSupportedFunctionBinding: "F24",
    normalizedHighestFunctionBinding: /** @type {const} */ ("F24"),
    unsupportedFunctionBinding: "F25",
    literalPlusBinding: "Ctrl++",
    normalizedPlusBinding: /** @type {const} */ ("Control+Plus"),
    missingKeyBinding: "Ctrl+Alt+",
    commandAliasBinding: "cmd+q",
    normalizedCommandBinding: /** @type {const} */ ("Super+Q"),
    layoutDependentKey: "@",
    controlModifier: () => ({ ctrlKey: true }),
    controlShiftModifiers: () => ({ ctrlKey: true, shiftKey: true }),
    japaneseLayoutBinding: /** @type {const} */ ("Control+@"),
    englishLayoutBinding: /** @type {const} */ ("Control+Shift+@"),
    spaceKey: " ",
    spaceBinding: /** @type {const} */ ("Control+Space"),
    plusKey: "+",
    plusBinding: /** @type {const} */ ("Control+Plus"),
    compositionActive: true,
    deadKey: "Dead",
    altGraphModifier: () => true,
    macQuitBinding: "Super+Q",
    navigationReservedBinding: "Tab",
    searchReservedBinding: "Control+F"
  },

  shortcutsValidation: {
    binding: /** @type {const} */ ("Control+F8"),
    legacySchema: 1,
    legacyReservedAssignment: "Control+F",
    migrationAccepted: true,
    legacyReservedGlobalBinding: "Control+F",
    clearedGlobalBinding: () => ({ ok: true, value: null }),
    noncanonicalAssignment: "ctrl+f8",
    changeOperation: "shortcutChange",
    unknownAction: "unknown",
    validAction: "jobs",
    unexpectedField: true
  },

  settingsShortcuts: {
    binding: /** @type {const} */ ("Control+F8"),
    changedAction: "jobs",
    macReservedBinding: "Super+Q",
    navigationReservedBinding: "Tab",
    searchReservedBinding: "Control+F",
    savedLogId: /** @type {const} */ ("log.shortcuts.saved"),
    unexpandedPlaceholderPattern: () => /[{}]/u,
    conflictingAction: "logs",
    clearedBinding: null,
    shortcutConflict: "error.shortcuts.conflict",
    staleRevisionError: "error.settings.conflict",
    closedStorageError: "error.storage.settings",
    clearedLogId: /** @type {const} */ ("log.shortcuts.cleared")
  },

  shortcutsDispatch: {
    jobsBinding: "Control+F8",
    searchBinding: "Control+F9",
    calculateBinding: "Control+F10",
    repeatedEvent: () => ({ repeat: true }),
    composingEvent: () => ({ isComposing: true }),
    handledEvent: () => ({ defaultPrevented: true }),
    altGraphEvent: () => ({
      getModifierState: () => true
    }),
    blockedSubmissionCount: 0,
    successfulSubmissionCount: 1,
    jobsKey: "F8",
    controlPressed: true,
    controlModifier: () => ({ ctrlKey: true }),
    blockedNavigation: () => [],
    successfulNavigation: () => ["jobs"],
    searchKey: "F9",
    calculateKey: "F10"
  }
};
