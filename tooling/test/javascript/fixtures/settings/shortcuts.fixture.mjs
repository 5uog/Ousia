/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { createRequire } from "node:module";
import { compileSources } from "../compile.fixture.mjs";

const root = compileSources(["config", "storage", "app/startup/settings", "ui/client"]);
const load = createRequire(import.meta.url);

export const shortcutModules = Object.freeze({ keys: "src/config/settings/operation/shortcut-key.js", settings: "src/config/settings/operation/shortcuts.js", globalSettings: "src/config/settings/operation/global-shortcut.js", service: "src/app/startup/settings/shortcuts.js", storage: "src/storage/settings/values.js", database: "src/storage/database/connection.js", catalog: "src/config/shared/messages/catalog.js", failures: "src/config/shared/messages/failure.js", validation: "src/config/ipc/validation.js", ipc: "src/config/ipc/channels.js", dispatch: "src/ui/client/interaction/shortcut-dispatch.js", navigation: "src/config/ui/navigation/navigation.js", interaction: "src/config/ui/interaction/shortcuts.js", definition: "src/config/settings/definition.js", platform: "src/config/app/desktop/platform.js", appearance: "src/config/settings/appearance/appearance.js" });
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
