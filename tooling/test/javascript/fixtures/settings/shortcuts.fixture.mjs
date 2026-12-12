/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { createRequire } from "node:module";
import { compileSources } from "../../helpers/compile.mjs";

const root = compileSources(["config", "constants", "storage", "app/startup/settings", "ui/client"]);
const load = createRequire(import.meta.url);

export const shortcutModules = Object.freeze({ keys: "src/config/settings/operation/shortcut-key.js", settings: "src/config/settings/operation/shortcuts.js", globalSettings: "src/config/settings/operation/global-shortcut.js", service: "src/app/startup/settings/shortcuts.js", storage: "src/storage/settings/values.js", database: "src/storage/database/connection.js", catalog: "src/config/shared/messages/catalog.js", failures: "src/config/shared/messages/failure.js", validation: "src/config/ipc/schemas/validation.js", ipc: "src/constants/ipc.js", dispatch: "src/ui/client/interaction/shortcut-dispatch.js", navigation: "src/config/ui/navigation/navigation.js", interaction: "src/config/ui/interaction/shortcuts.js", definition: "src/config/settings/definition.js", platform: "src/config/app/desktop/platform.js", appearance: "src/config/settings/appearance/appearance.js" });
export const shortcutDatabase = join(root, "keyboard-shortcuts.sqlite3");

export function loadShortcutFixture(module) {
  return load(join(root, module));
}

const { ApplicationFailure } = loadShortcutFixture(shortcutModules.failures);

export const errorId = (id) => (error) => error instanceof ApplicationFailure && error.error.id === id;

export const shortcutsCases = {
  shortcutsKeys: {
    canonicalShortcut: "shift+ctrl+a",
    expectedCanonicalShortcut: /** @type {const} */ ("Control+Shift+A"),
    canonicalShortcut2: "ctrl+control+a",
    canonicalShortcutA: "a",
    expectedCanonicalShortcutA: /** @type {const} */ ("A"),
    canonicalShortcutF24: "F24",
    expectedCanonicalShortcutF24: /** @type {const} */ ("F24"),
    canonicalShortcutF25: "F25",
    canonicalShortcut3: "Ctrl++",
    expectedCanonicalShortcut2: /** @type {const} */ ("Control+Plus"),
    canonicalShortcut4: "Ctrl+Alt+",
    canonicalShortcut5: "cmd+q",
    expectedCanonicalShortcut3: /** @type {const} */ ("Super+Q"),
    keyEvent: "@",
    keyEventSecond: () => ({ ctrlKey: true }),
    keyEventSecondCtrlKeyShiftKey: () => ({ ctrlKey: true, shiftKey: true }),
    expectedShortcutFromEvent: /** @type {const} */ ("Control+@"),
    expectedShortcutFromEvent2: /** @type {const} */ ("Control+Shift+@"),
    keyEventSample: " ",
    expectedShortcutFromEvent3: /** @type {const} */ ("Control+Space"),
    keyEvent2: "+",
    expectedShortcutFromEvent4: /** @type {const} */ ("Control+Plus"),
    isComposing: true,
    keyEventDead: "Dead",
    includes: "Super+Q",
    includesTab: "Tab",
    includes2: "Control+F"
  },

  shortcutsValidation: {
    binding: /** @type {const} */ ("Control+F8"),
    migrate: 1,
    jobs: "Control+F",
    ok: true,
    migrateSecond: "Control+F",
    expectedMigrate: () => ({ ok: true, value: null }),
    jobs2: "ctrl+f8",
    isRequest: "shortcutChange",
    action: "unknown",
    actionJobs: "jobs",
    extra: true
  },

  settingsShortcuts: {
    binding: /** @type {const} */ ("Control+F8"),
    action: "jobs",
    value: "Super+Q",
    valueTab: "Tab",
    value2: "Control+F",
    expectedId: /** @type {const} */ ("log.shortcuts.saved"),
    expectedRendered: () => /[{}]/u,
    actionLogs: "logs",
    valueNull: null,
    expectedIdLogShortcutsCleared: /** @type {const} */ ("log.shortcuts.cleared")
  },

  shortcutsDispatch: {
    jobs: "Control+F8",
    search: "Control+F9",
    calculate: "Control+F10",
    testSecond: () => ({ repeat: true }),
    testSecondIsComposing: () => ({ isComposing: true }),
    testSecondDefaultPrevented: () => ({ defaultPrevented: true }),
    keyEvent: "F8",
    ctrlKey: true,
    keyEventSecond: () => ({ ctrlKey: true }),
    expectedNavigation: () => [],
    expectedNavigation2: () => ["jobs"],
    keyEventF9: "F9",
    keyEventF10: "F10"
  }
};
