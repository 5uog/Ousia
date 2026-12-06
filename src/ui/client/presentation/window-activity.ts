/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useSyncExternalStore } from "react";

function activeWindow(): boolean {
  return !document.hidden && document.hasFocus();
}

function subscribeActivity(update: () => void): () => void {
  window.addEventListener("focus", update);
  window.addEventListener("blur", update);
  document.addEventListener("visibilitychange", update);

  return () => {
    window.removeEventListener("focus", update);
    window.removeEventListener("blur", update);
    document.removeEventListener("visibilitychange", update);
  };
}

export function useWindowActivity(): boolean {
  return useSyncExternalStore(subscribeActivity, activeWindow);
}
