/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { WORKER_KIND } from "../../../constants/worker";
import { useContext } from "react";
import { RegionalContext } from "../../client/regional/context";
import { formatDecimal } from "../../client/regional/decimal-format";
import { Money } from "./money";
import { useEffect, useState } from "react";
import { isActiveJob } from "../../../config/jobs/schemas/contract";
import type { JobArtifact, JobRecord } from "../../../config/jobs/schemas/contract";
import type { Language } from "../../../config/settings/appearance/appearance";
import type { Message } from "../../../config/shared/messages/types";
import { desktop, reportClientFailure } from "../../client/state/transport";
import { ContextualHelp } from "../overlays/contextual-help";
import { EmptyProjectionResult, ProjectionResult } from "./projection-result";

type Props = {
  job: JobRecord;
  language: Language;
  text: (message: Message) => string
};

export function JobResult({ job, language, text }: Props) {
  const regional = useContext(RegionalContext);
  const [artifact, setArtifact] = useState<JobArtifact | null>(null);
  const [error, setError] = useState<Message | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setArtifact(null);
    setError(null);

    if (job.state === "completed") {
      void desktop.jobResult(job.id).then((result) => {
        if (!active) return;

        if (result.ok) setArtifact(result.value);
        else setError(result.error);
      }).catch((error) => {
        if (!active) return;

        reportClientFailure(error);
        setError({ id: "error.request.failed" });
      });
    }

    return () => {
      active = false;
    };
  }, [job.id, job.state, reload]);

  const input = job.manifest.input;
  const result = artifact?.result;

  if (input.kind === WORKER_KIND.projection && !result && !error && !job.error) return <EmptyProjectionResult loading={isActiveJob(job.state) || job.state === "completed"} text={text} />;

  return (<>
    {job.error && <p className="calculation-error" role="alert">{text({ id: job.error })}</p>}
    {job.state === "completed" && !result && !error && <p role="status" className="calculation-empty">{text({ id: "ui.loading" })}</p>}
    {error && <div role="alert" className="calculation-error">
      <p>{text(error)}</p>
      <button className="quiet-button" type="button" onClick={() => setReload((value) => value + 1)}>{text({ id: "ui.retry" })}</button>
    </div>}
    {input.kind === WORKER_KIND.projection && result?.kind === WORKER_KIND.projection && <ProjectionResult input={input} result={result} language={language} text={text} />}
    {result?.kind === WORKER_KIND.money && <dl className="calculation-metrics">
      <div className="calculation-metric calculation-metric-primary">
        <dt>{text({ id: "ui.jobs.result" })}</dt>
        <dd><Money value={result.amount} currency={result.currency} language={language} metric /></dd>
      </div>
    </dl>}
    {result?.kind === WORKER_KIND.reference && <dl className="calculation-input-summary">
      <div>
        <dt className="contextual-help-anchor">{text({ id: "ui.jobs.expected_price" })}<ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: "ui.jobs.help.reference" })} required /></dt>
        <dd><span className="calculation-number">{formatDecimal(result.expectedPrice, language, regional)}</span></dd>
      </div>
      <div>
        <dt>{text({ id: "ui.jobs.variance" })}</dt>
        <dd><span className="calculation-number">{formatDecimal(result.thirdPeriodVariance, language, regional)}</span></dd>
      </div>
    </dl>}
  </>);
}
