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
const { SHORTCUT_INTERACTION } = loadShortcutFixture(shortcutModules.interaction);

export const errorId = (id) => (error) => error instanceof ApplicationFailure && error.error.id === id;

export function keyEvent(key, overrides = {}) {
  return {
    key,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    isComposing: false,
    repeat: false,
    defaultPrevented: false,
    target: null,
    getModifierState: () => false,
    preventDefault() {
      this.defaultPrevented = true;
    },
    ...overrides
  };
}

export function installShortcutDom(context) {
  const state = { activeElement: null, modal: false, submissions: 0 };
  const targets = new Map();

  class Element {
    isContentEditable = false;
    editable = false;
    inert = false;
    disabled = false;
    closest(selector) {
      if (selector === SHORTCUT_INTERACTION.editableSelector && this.editable) return this;
      if (selector === SHORTCUT_INTERACTION.inertSelector && this.inert) return this;

      return null;
    }
    matches(selector) {
      return selector === SHORTCUT_INTERACTION.disabledSelector && this.disabled;
    }
  }

  class Input extends Element {
    focus() {
      state.activeElement = this;
    }
  }

  class Button extends Element {
    click() {
      state.submissions += 1;
    }
  }

  const document = {
    get activeElement() {
      return state.activeElement;
    },
    getElementById: (id) => targets.get(id) ?? null,
    querySelector: (selector) => selector === SHORTCUT_INTERACTION.modalSelector && state.modal ? {} : null
  };
  const globals = { HTMLElement: Element, HTMLInputElement: Input, HTMLButtonElement: Button, document };
  const previous = Object.fromEntries(Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));

  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  context.after(() => {
    for (const [key, descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  });

  return { state, targets, Element, Input, Button };
}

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
