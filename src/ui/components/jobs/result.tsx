/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useState } from "react";
import { isActiveJob } from "../../../config/jobs/contract";
import type { JobArtifact, JobRecord } from "../../../config/jobs/contract";
import type { ProjectionInput } from "../../../config/runtime/contract";
import type { Language } from "../../../config/settings/appearance";
import type { Message } from "../../../config/shared/messages/types";
import { desktop } from "../../client/transport";
import { ContextualHelp } from "../contextual-help";
import { formatDecimal, ProjectionResult } from "./projection-result";

type Props = {
  job: JobRecord;
  cancelling: boolean;
  cancel: (id: string) => void;
  reuse: (input: ProjectionInput) => void;
  language: Language;
  text: (message: Message) => string
};
export function JobResult({ job, cancelling, cancel, reuse, language, text }: Props) {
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
      }).catch(() => {
        if (active) setError({ id: "error.request.failed" });
      });
    }
    return () => {
      active = false;
    };
  }, [job.id, job.state, reload]);
  const input = job.manifest.input;
  const result = artifact?.result;
  return (<>
    <div className="calculation-result-heading"><strong>{text({ id: `ui.jobs.kind.${input.kind}` })}</strong><span className="calculation-state" data-state={job.state}>{text({ id: `ui.jobs.state.${job.state}` })}</span></div>
    {input.kind === "projection" && <dl className="calculation-input-summary">
      <div><dt>{text({ id: "ui.jobs.initial" })}</dt><dd>{formatDecimal(input.initial, language)}{` ${input.currency}`}</dd></div>
      <div><dt>{text({ id: "ui.jobs.contribution" })}</dt><dd>{formatDecimal(input.contribution, language)}{` ${input.currency}`}</dd></div>
      <div><dt>{text({ id: "ui.jobs.monthly_rate" })}</dt><dd>{formatDecimal(input.monthlyRate, language)}{"%"}</dd></div>
      <div><dt>{text({ id: "ui.jobs.months" })}</dt><dd>{input.months}</dd></div>
    </dl>}
    {input.kind === "projection" && !isActiveJob(job.state) && <div className="field-grid calculation-reuse"><button className="quiet-button" type="button" onClick={() => reuse(input)}>{text({ id: "ui.jobs.reuse" })}</button></div>}
    {isActiveJob(job.state) && <>
      {job.state !== "queued" && <div className="calculation-progress"><progress className="runtime-progress" aria-label={text({ id: "ui.jobs.progress" })} max={job.progress?.total ?? 1} value={job.progress?.total === null || !job.progress ? undefined : job.progress.processed} /><span>{job.progress?.total === null || !job.progress ? text({ id: "ui.jobs.stage.calculation" }) : `${job.progress.processed} / ${job.progress.total}`}</span></div>}
      <div className="settings-actions"><button className="quiet-button" type="button" disabled={job.state === "cancel_requested" || cancelling} onClick={() => cancel(job.id)}>{text({ id: "ui.cancel" })}</button></div>
    </>}
    {job.error && <p className="calculation-error" role="alert">{text({ id: job.error })}</p>}
    {job.state === "completed" && !result && !error && <p role="status" className="calculation-empty">{text({ id: "ui.loading" })}</p>}
    {error && <div role="alert" className="calculation-error"><p>{text(error)}</p><button className="quiet-button" type="button" onClick={() => setReload((value) => value + 1)}>{text({ id: "ui.retry" })}</button></div>}
    {input.kind === "projection" && result?.kind === "projection" && <ProjectionResult input={input} result={result} language={language} text={text} />}
    {result?.kind === "money" && <dl className="calculation-metrics"><div className="calculation-metric calculation-metric-primary"><dt>{text({ id: "ui.jobs.result" })}</dt><dd>{formatDecimal(result.amount, language)}<small>{result.currency}</small></dd></div></dl>}
    {result?.kind === "reference" && <dl className="calculation-input-summary"><div><dt className="contextual-help-anchor">{text({ id: "ui.jobs.expected_price" })}<ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: "ui.jobs.help.reference" })} /></dt><dd>{result.expectedPrice}</dd></div><div><dt>{text({ id: "ui.jobs.variance" })}</dt><dd>{result.thirdPeriodVariance}</dd></div></dl>}
  </>);
}
