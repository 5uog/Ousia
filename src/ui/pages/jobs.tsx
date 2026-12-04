/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useState } from "react";
import type { JobArtifact, JobRecord } from "../../config/jobs/contract";
import { ROUNDING_MODES } from "../../config/runtime/contract";
import type { CalculationInput, Rounding } from "../../config/runtime/contract";
import { isCalculationInput } from "../../config/runtime/validation";
import type { Message } from "../../config/shared/messages/types";
import { UI_TARGETS } from "../../config/ui/navigation";
import { ContextualHelp } from "../components/contextual-help";
import { desktop } from "../client/transport";

function JobDetails({ job, text }: {
  job: JobRecord;
  text: (message: Message) => string
}) {
  const [artifact, setArtifact] = useState<JobArtifact | null>(null);
  const [error, setError] = useState<Message | null>(null);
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
  }, [job.id, job.state]);
  return (<section className="settings-section">
    <h3>{text({ id: "ui.jobs.manifest" })}</h3>
    <pre className="job-document">{JSON.stringify(job.manifest, null, 2)}</pre>
    {job.requestId && (<p className="field">{text({ id: "ui.jobs.request" })}{`: ${job.requestId}`}</p>)}
    {job.error && (<p role="alert">{text({ id: job.error })}</p>)}
    {job.artifact && (<>
      <h3>{text({ id: "ui.jobs.artifact" })}</h3>
      <pre className="job-document">{JSON.stringify(job.artifact, null, 2)}</pre>
      {artifact ? (<pre className="job-document">{JSON.stringify(artifact.result, null, 2)}</pre>) : !error && (<p role="status">{text({ id: "ui.loading" })}</p>)}
    </>)}
    {error && (<p role="alert">{text(error)}</p>)}
  </section>);
}

export function JobsPage({ revision, text }: {
  revision: number;
  text: (message: Message) => string
}) {
  const [kind, setKind] = useState<Exclude<CalculationInput["kind"], "projection">>("add");
  const [currency, setCurrency] = useState("JPY");
  const [otherCurrency, setOtherCurrency] = useState("JPY");
  const [amount, setAmount] = useState("100.00");
  const [otherAmount, setOtherAmount] = useState("0.25");
  const [quantity, setQuantity] = useState("1");
  const [scale, setScale] = useState("2");
  const [rounding, setRounding] = useState<Rounding>("half_even");
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [selection, setSelection] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Message | null>(null);
  const [loadError, setLoadError] = useState<Message | null>(null);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    void desktop.jobList().then((result) => {
      if (!active) return;
      if (result.ok) {
        setJobs(result.value);
        setLoadError(null);
      } else setLoadError(result.error);
    }).catch(() => {
      if (active) setLoadError({ id: "error.request.failed" });
    });
    return () => {
      active = false;
    };
  }, [revision, reload]);
  const selected = jobs.find((job) => job.id === selection);
  async function submit() {
    const input: CalculationInput = kind === "reference" ? { kind } : kind === "add" ? { kind, currency, amount, otherCurrency, otherAmount } : { kind, currency, amount, quantity, scale: scale === "" ? -1 : Number(scale), rounding };
    if (!isCalculationInput(input)) {
      setError({ id: "error.invalid.request" });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await desktop.jobSubmit(input);
      if (result.ok) {
        setSelection(result.value.id);
        setReload((value) => value + 1);
      } else setError(result.error);
    } catch {
      setError({ id: "error.request.failed" });
    } finally {
      setBusy(false);
    }
  }
  async function cancel(id: string) {
    setError(null);
    try {
      const result = await desktop.jobCancel(id);
      if (!result.ok) setError(result.error);
      else setReload((value) => value + 1);
    } catch {
      setError({ id: "error.request.failed" });
    }
  }
  return (<section className="tab-panel application-panel" data-panel="jobs">
    <div className="settings-form">
      <section className="settings-section">
        <h3 className="contextual-help-anchor">{text({ id: "ui.jobs.new" })}<ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: "ui.jobs.scope" })} /></h3>
        <form onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}>
          <div className="field-grid">
            <label className="field"><span>{text({ id: "ui.jobs.operation" })}</span><select id={UI_TARGETS.jobs} value={kind} onChange={(event) => {
              const value = event.target.value;
              if (value === "add" || value === "multiply" || value === "reference") setKind(value);
            }}>{(["add", "multiply", "reference"] as const).map((value) => (<option key={value} value={value}>{text({ id: `ui.jobs.kind.${value}` })}</option>))}</select></label>
            {kind !== "reference" && (<>
              <label className="field"><span>{text({ id: "ui.jobs.currency" })}</span><input type="text" value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} /></label>
              <label className="field"><span>{text({ id: "ui.jobs.amount" })}</span><input type="text" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
            </>)}
            {kind === "add" && (<>
              <label className="field"><span>{text({ id: "ui.jobs.other_currency" })}</span><input type="text" value={otherCurrency} onChange={(event) => setOtherCurrency(event.target.value.toUpperCase())} /></label>
              <label className="field"><span>{text({ id: "ui.jobs.other_amount" })}</span><input type="text" inputMode="decimal" value={otherAmount} onChange={(event) => setOtherAmount(event.target.value)} /></label>
            </>)}
            {kind === "multiply" && (<>
              <label className="field"><span>{text({ id: "ui.jobs.quantity" })}</span><input type="text" inputMode="decimal" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>
              <label className="field"><span>{text({ id: "ui.jobs.scale" })}</span><input type="number" min={0} max={18} step={1} value={scale} onChange={(event) => setScale(event.target.value)} /></label>
              <label className="field"><span>{text({ id: "ui.jobs.rounding" })}</span><select value={rounding} onChange={(event) => {
                const value = ROUNDING_MODES.find((mode) => mode === event.target.value);
                if (value) setRounding(value);
              }}>{ROUNDING_MODES.map((mode) => (<option key={mode} value={mode}>{text({ id: `ui.jobs.rounding.${mode}` })}</option>))}</select></label>
            </>)}
          </div>
          <div className="settings-actions"><button className="quiet-button" type="submit" disabled={busy}>{text({ id: "ui.jobs.submit" })}</button></div>
        </form>
        {error && (<p role="alert">{text(error)}</p>)}
      </section>
      <section className="settings-section">
        <h3>{text({ id: "ui.jobs.history" })}</h3>
        {loadError && (<div role="alert"><p>{text(loadError)}</p><button className="quiet-button" type="button" onClick={() => setReload((value) => value + 1)}>{text({ id: "ui.retry" })}</button></div>)}
        {!jobs.length && !loadError && (<p>{text({ id: "ui.jobs.empty" })}</p>)}
        {jobs.length > 0 && (<div className="job-table-container"><table className="job-table">
          <thead><tr>{(["created", "operation", "state", "progress", "actions"] as const).map((column) => (<th key={column} scope="col">{text({ id: `ui.jobs.${column}` })}</th>))}</tr></thead>
          <tbody>{jobs.map((job) => (<tr key={job.id}>
            <td>{job.manifest.createdAt}</td>
            <td>{text({ id: `ui.jobs.kind.${job.manifest.input.kind}` })}</td>
            <td>{text({ id: `ui.jobs.state.${job.state}` })}</td>
            <td>{job.progress ? (<><progress aria-label={text({ id: "ui.jobs.progress" })} max={job.progress.total ?? undefined} value={job.progress.total === null ? undefined : job.progress.processed} /><span>{job.progress.total === null ? String(job.progress.processed) : `${job.progress.processed}/${job.progress.total}`}</span><span>{text({ id: `ui.jobs.stage.${job.progress.stage}` })}</span></>) : (<span>{text({ id: "ui.jobs.no_progress" })}</span>)}</td>
            <td><button className="quiet-button" type="button" aria-pressed={selection === job.id} onClick={() => setSelection(job.id)}>{text({ id: "ui.jobs.details" })}</button>{(job.state === "queued" || job.state === "running") && (<button className="quiet-button" type="button" onClick={() => void cancel(job.id)}>{text({ id: "ui.cancel" })}</button>)}</td>
          </tr>))}</tbody>
        </table></div>)}
      </section>
      {selected && (<JobDetails key={selected.id} job={selected} text={text} />)}
    </div>
  </section>);
}
