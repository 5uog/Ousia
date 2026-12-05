/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useRef, useState } from "react";
import { desktop } from "./transport";
import type { Message } from "../../config/shared/messages/types";

export function useStorageSettings() {
  const pending = useRef(false);
  const [root, setRoot] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState<Message | null>(null);

  useEffect(() => {
    let active = true;
    void desktop.storageRoot().then((result) => {
      if (!active) return;

      if (result.ok) setRoot(result.value);
      else setError(result.error);
    }).catch(() => {
      if (active) setError({ id: "error.request.failed" });
    });

    return () => {
      active = false;
    };
  }, []);

  async function relocate() {
    if (pending.current) return;

    pending.current = true;
    setChanging(true);
    setError(null);

    try {
      const result = await desktop.relocateStorage();
      if (result.ok) setRoot(result.value);
      else setError(result.error);
    } catch {
      setError({ id: "error.request.failed" });
    } finally {
      pending.current = false;
      setChanging(false);
    }
  }

  return { root, changing, error, relocate };
}

export type StorageSettingsState = ReturnType<typeof useStorageSettings>;
