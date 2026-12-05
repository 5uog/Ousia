/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useRef, useState } from "react";
import { desktop, reportClientFailure } from "./transport";

export function useMaintenance() {
  const pending = useRef(false);
  const [working, setWorking] = useState(false);

  async function run(operation: () => ReturnType<typeof desktop.clearCache>, restartOnSuccess = false) {
    if (pending.current) return;

    pending.current = true;
    setWorking(true);
    let restarting = false;
    try {
      const result = await operation();
      if (!result.ok) reportClientFailure();
      restarting = restartOnSuccess && result.ok && result.value;
    } catch {
      reportClientFailure();
    } finally {
      if (!restarting) {
        pending.current = false;
        setWorking(false);
      }
    }
  }

  return {
    working,
    clearCache: () => run(desktop.clearCache),
    copyInfo: () => run(desktop.copyBuildInfo),
    resetLocalData: () => run(desktop.resetLocalData, true)
  };
}

export type MaintenanceState = ReturnType<typeof useMaintenance>;
