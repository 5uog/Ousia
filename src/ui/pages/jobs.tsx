/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { WORKER_KIND } from "../../constants/worker";
import { UI_TARGETS } from "../../config/ui/navigation/navigation";
import { jobSearchTarget } from "../../config/ui/navigation/search-history";
import { isActiveJob } from "../../config/jobs/schemas/contract";
import { memo, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { JobRecord } from "../../config/jobs/schemas/contract";
import type { CalculationInput, ProjectionInput } from "../../config/runtime/schemas/contract";
import { isCalculationInput } from "../../config/runtime/schemas/validation";
import type { Language } from "../../config/settings/appearance/appearance";
import type { Message } from "../../config/shared/messages/types";
import { desktop, reportClientFailure } from "../client/state/transport";
import { MotionContext } from "../client/interface/projection-context";
import { ProjectionForm } from "../components/jobs/projection-form";
import { EmptyProjectionResult } from "../components/jobs/projection-result";
import { JobResult } from "../components/jobs/result";
import { JobHistory } from "../components/jobs/history";

export const JobsPage = memo(function JobsPage({ revision, language, text, searchTarget, searchRequest, searchHandled }: {
  searchTarget: string | null;
  searchRequest: number | null;
  searchHandled: (request: number) => void;
  revision: number;
  language: Language;
  text: (message: Message) => string
}) {
  const { motionEnabled } = useContext(MotionContext);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [restored, setRestored] = useState<{
    revision: number;
    input: ProjectionInput
  } | null>(null);
  const [selection, setSelection] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

  const [removalError, setRemovalError] = useState<Message | null>(null);
  const removalLock = useRef(new Set<string>());
  const [removing, setRemoving] = useState<readonly string[]>([]);

  const [error, setError] = useState<Message | null>(null);
  const [loadError, setLoadError] = useState<Message | null>(null);
  const [resolvedList, setResolvedList] = useState<{
    revision: number;
    reload: number;
    success: boolean
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    void desktop.jobList().then((result) => {
      if (!active) return;

      if (result.ok) {
        setJobs(result.value);
        setSelection((current) => result.value.some((job) => job.id === current) ? current : result.value[0]?.id ?? null);
        setLoadError(null);
      } else setLoadError(result.error);
      setResolvedList({ revision, reload, success: result.ok });
    }).catch((error) => {
      if (!active) return;

      reportClientFailure(error);
      setLoadError({ id: "error.request.failed" });
      setResolvedList({ revision, reload, success: false });
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [revision, reload]);

  const selectHistory = useCallback((id: string) => {
    const job = jobs.find((record) => record.id === id);
    if (!job) return;

    setSelection(id);

    if (job.manifest.input.kind === WORKER_KIND.projection) {
      const input = job.manifest.input;
      setRestored((current) => ({ revision: (current?.revision ?? 0) + 1, input }));
      setError(null);
    }
  }, [jobs]);

  useEffect(() => {
    if (!searchTarget || searchRequest === null || loading || resolvedList?.revision !== revision || resolvedList.reload !== reload) return;

    const job = resolvedList.success ? jobs.find((record) => record.id === searchTarget && !isActiveJob(record.state)) : undefined;
    if (job) {
      selectHistory(job.id);

      const element = document.getElementById(jobSearchTarget(job.id));
      element?.focus({ preventScroll: true });
      element?.scrollIntoView({ block: "center", behavior: motionEnabled ? "smooth" : "instant" });
    }
    searchHandled(searchRequest);
  }, [searchTarget, searchRequest, loading, resolvedList, revision, reload, jobs, searchHandled, selectHistory, motionEnabled]);

  const selected = jobs.find((job) => job.id === selection);

  async function submit(input: CalculationInput) {
    if (submitting.current) return;
    if (!isCalculationInput(input)) {
      setError({ id: "error.invalid.request" });
      return;
    }

    submitting.current = true;
    setBusy(true);
    setError(null);

    try {
      const result = await desktop.jobSubmit(input);
      if (result.ok) {
        setJobs((current) => [result.value, ...current.filter((job) => job.id !== result.value.id)]);
        setSelection(result.value.id);
        setReload((value) => value + 1);
      } else setError(result.error);
    } catch (error) {
      reportClientFailure(error);
      setError({ id: "error.request.failed" });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (removalLock.current.has(id)) return;

    removalLock.current.add(id);
    setRemoving([...removalLock.current]);
    setRemovalError(null);

    try {
      const result = await desktop.jobRemove(id);
      if (!result.ok) setRemovalError(result.error);
      else if (result.value) setJobs((current) => current.filter((job) => job.id !== id));
    } catch (error) {
      reportClientFailure(error);
      setRemovalError({ id: "error.request.failed" });
    } finally {
      removalLock.current.delete(id);
      setRemoving([...removalLock.current]);
      setReload((value) => value + 1);
    }
  }

  return (<section id={UI_TARGETS.jobs} tabIndex={-1} className="tab-panel application-panel" data-panel="jobs">
    <div className="settings-form">
      <div className="settings-section calculation-layout">
        <div className="calculation-left">
          <ProjectionForm language={language} key={restored?.revision ?? 0} restored={restored?.input} text={text} busy={busy} submit={submit} />
          {error && <p className="calculation-error" role="alert">{text(error)}</p>}
        </div>
        <section className="calculation-panel calculation-right">
          <h3>{text({ id: !selected || selected.manifest.input.kind === WORKER_KIND.projection ? "ui.jobs.projection_result" : "ui.jobs.result" })}</h3>
          {selected ? <JobResult key={selected.id} job={selected} language={language} text={text} /> : <EmptyProjectionResult loading={loading} text={text} />}
        </section>
      </div>
      {loadError && <section className="settings-section calculation-error" role="alert">
        <p>{text(loadError)}</p>
        <button className="quiet-button" type="button" onClick={() => setReload((value) => value + 1)}>{text({ id: "ui.retry" })}</button>
      </section>}
      {!loading && <JobHistory jobs={jobs} selected={selection} language={language} text={text} select={selectHistory} removing={removing} removalError={removalError} remove={(id) => void remove(id)} />}
    </div>
  </section>);
});
