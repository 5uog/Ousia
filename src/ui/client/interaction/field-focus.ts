/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { projectAttribute } from "../layout/dom-projection";
import { FIELD_FOCUS } from "../../../config/ui/interaction/focus";

export function observeFieldFocus(root: HTMLElement): () => void {
  function setMode(mode: typeof FIELD_FOCUS.keyboard | typeof FIELD_FOCUS.pointer) {
    projectAttribute(root, FIELD_FOCUS.attribute, mode);
  }

  function pointer() {
    setMode(FIELD_FOCUS.pointer);
  }

  function keyboard(event: KeyboardEvent) {
    if (event.key === FIELD_FOCUS.navigationKey) setMode(FIELD_FOCUS.keyboard);
  }

  setMode(FIELD_FOCUS.keyboard);
  window.addEventListener("pointerdown", pointer, true);
  window.addEventListener("keydown", keyboard, true);

  return () => {
    window.removeEventListener("pointerdown", pointer, true);
    window.removeEventListener("keydown", keyboard, true);
    projectAttribute(root, FIELD_FOCUS.attribute, null);
  };
}
