/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { isActiveJob } from "../../../config/jobs/contract";
import type { Message } from "../../../config/shared/messages/types";
import { desktop, reportClientFailure } from "../../client/state/transport";

export function Footer({ revision, version, text, children }: {
  revision: number;
  version: string;
  children?: ReactNode;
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

  return (<footer className="workspace-footer">
    <div className="footer-controls">{children}</div>
    <span className="footer-calculations" role="status">{text(count !== null ? {
      id: "ui.footer.jobs",
      params: { count }
    } : { id: failed ? "ui.footer.unavailable" : "ui.loading" })}</span>
    <span className="footer-version" aria-label={text({
      id: "ui.version.full",
      params: { version }
    })}>{text({
      id: "ui.version.short",
      params: { version }
    })}</span>
  </footer>);
}
