/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useState } from "react";
import type { Snapshot } from "../../../config/ipc/contract";
import type { Message } from "../../../config/shared/messages/types";
import { desktop } from "./transport";

export function useDesktop() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setStartupError] = useState<Message | null>(null);
  const [attempt, setAttempt] = useState(0);
  const accept = (next: Snapshot) => setSnapshot((current) => {
    if (!current) return next;
    if (next.revision < current.revision) return current;

    return next.appearanceRevision === current.appearanceRevision ? { ...next, appearance: current.appearance } : next;
  });

  useEffect(() => {
    let active = true;
    const receive = (next: Snapshot) => {
      if (active) accept(next);
    };
    let dispose: () => void;

    try {
      dispose = desktop.subscribe(receive);
    } catch {
      setStartupError({ id: "ui.unknown" });
      return;
    }

    void desktop.snapshot().then((result) => {
      if (!active) return;

      if (result.ok) receive(result.value);
      else setStartupError(result.error);
    }).catch(() => {
      if (active) setStartupError({ id: "ui.unknown" });
    });

    return () => {
      active = false;
      dispose();
    };
  }, [attempt]);

  return {
    snapshot,
    accept,
    error,
    retry: () => {
      setStartupError(null);
      setAttempt((value) => value + 1);
    }
  };
}
