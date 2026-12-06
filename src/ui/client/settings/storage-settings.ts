/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useRef, useState } from "react";
import { desktop, reportClientFailure } from "../state/transport";

export function useStorageSettings() {
  const pending = useRef(false);
  const [loading, setLoading] = useState(true);
  const [root, setRoot] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    let active = true;
    void desktop.storageRoot().then((result) => {
      if (!active) return;

      if (result.ok) setRoot(result.value);
    }).catch(() => {
      reportClientFailure();
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  async function relocate() {
    if (pending.current) return;

    pending.current = true;
    setChanging(true);

    try {
      const result = await desktop.relocateStorage();
      if (result.ok) setRoot(result.value);
    } catch {
      reportClientFailure();
    } finally {
      pending.current = false;
      setChanging(false);
    }
  }

  return { root, loading, changing, relocate };
}

export type StorageSettingsState = ReturnType<typeof useStorageSettings>;
