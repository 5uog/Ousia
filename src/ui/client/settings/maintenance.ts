/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useCallback, useMemo, useRef, useState } from "react";
import { desktop, reportClientFailure } from "../state/transport";

export function useMaintenance() {
  const pending = useRef(false);
  const [working, setWorking] = useState(false);

  const run = useCallback(async (operation: () => ReturnType<typeof desktop.clearCache>, restartOnSuccess = false) => {
    if (pending.current) return;

    pending.current = true;
    setWorking(true);
    let restarting = false;

    try {
      const result = await operation();
      restarting = restartOnSuccess && result.ok && result.value;
    } catch (error) {
      reportClientFailure(error);
    } finally {
      if (!restarting) {
        pending.current = false;
        setWorking(false);
      }
    }
  }, []);

  return useMemo(() => ({
    working,
    clearCache: () => run(desktop.clearCache),
    copyInfo: () => run(desktop.copyBuildInfo),
    resetLocalData: () => run(desktop.resetLocalData, true)
  }), [working, run]);
}

export type MaintenanceState = ReturnType<typeof useMaintenance>;
