/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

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

export function installShortcutDom(context, interaction) {
  const state = { activeElement: null, modal: false, submissions: 0 };
  const targets = new Map();

  class Element {
    isContentEditable = false;
    editable = false;
    inert = false;
    disabled = false;
    closest(selector) {
      if (selector === interaction.editableSelector && this.editable) return this;
      if (selector === interaction.inertSelector && this.inert) return this;

      return null;
    }
    matches(selector) {
      return selector === interaction.disabledSelector && this.disabled;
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
    querySelector: (selector) => selector === interaction.modalSelector && state.modal ? {} : null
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
