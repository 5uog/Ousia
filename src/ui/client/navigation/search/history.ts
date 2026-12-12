/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useState } from "react";
import { isActiveJob } from "../../../../config/jobs/schemas/contract";
import type { JobRecord } from "../../../../config/jobs/schemas/contract";
import { desktop, reportClientFailure } from "../../state/transport";

export function useSearchHistoryJobs(enabled: boolean, revision: number) {
  const [loaded, setLoaded] = useState<{
    revision: number;
    jobs: readonly JobRecord[]
  } | null>(null);

  useEffect(() => {
    setLoaded(null);
    if (!enabled) return;

    let active = true;
    void desktop.jobList().then((result) => {
      if (active && result.ok) setLoaded({ revision, jobs: result.value.filter((job) => !isActiveJob(job.state)) });
    }).catch((error) => {
      if (active) reportClientFailure(error);
    });

    return () => {
      active = false;
    };
  }, [enabled, revision]);

  return enabled && loaded?.revision === revision ? loaded.jobs : [];
}
