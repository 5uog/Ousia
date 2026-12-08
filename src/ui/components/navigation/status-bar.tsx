/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useState } from "react";
import { isActiveJob } from "../../../config/jobs/contract";
import type { Message } from "../../../config/shared/messages/types";
import { desktop, reportClientFailure } from "../../client/state/transport";

export function StatusBar({ revision, text }: {
  revision: number;
  text: (message: Message) => string
}) {
  const [count, setCount] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void desktop.jobList().then((result) => {
      if (!active) return;
      setFailed(!result.ok);
      setCount(result.ok ? result.value.filter((job) => isActiveJob(job.state)).length : null);
    }).catch(() => {
      if (!active) return;

      setFailed(true);
      setCount(null);

      reportClientFailure();
    });

    return () => {
      active = false;
    };
  }, [revision]);

  return (<footer className="workspace-status" role="status">
    {text(count !== null ? {
      id: "ui.status.jobs",
      params: { count }
    } : { id: failed ? "ui.status.unavailable" : "ui.loading" })}
  </footer>);
}
