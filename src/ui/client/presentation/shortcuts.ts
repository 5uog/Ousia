/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useLayoutEffect } from "react";
import type { ShortcutSnapshot } from "../../../config/settings/operation/shortcuts";
import { SHORTCUT_INTERACTION } from "../../../config/ui/presentation/shortcuts";
import type { NavigationIntent } from "../../../config/ui/navigation/navigation";
import { desktop, reportClientFailure } from "../state/transport";
import { dispatchShortcut } from "./shortcut-dispatch";

export function useShortcuts(snapshot: ShortcutSnapshot | undefined, navigate: (intent: NavigationIntent) => void) {
  const record = snapshot?.record;
  const reserved = snapshot?.reserved;

  useLayoutEffect(() => {
    if (!record || !reserved) return;

    const keydown = (event: KeyboardEvent) => dispatchShortcut(event, record.value, reserved, navigate);
    window.addEventListener(SHORTCUT_INTERACTION.event, keydown);
    void desktop.observeShortcuts(record.revision).catch(reportClientFailure);

    return () => window.removeEventListener(SHORTCUT_INTERACTION.event, keydown);
  }, [record, reserved, navigate]);
}
