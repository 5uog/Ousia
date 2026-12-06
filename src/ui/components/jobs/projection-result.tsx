/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useId, useState } from "react";
import { PROJECTION_CHART, gainTone } from "../../../config/ui/projection";
import type { ProjectionInput, ProjectionResult as Result } from "../../../config/runtime/contract";
import type { Language } from "../../../config/settings/appearance/appearance";
import type { Message } from "../../../config/shared/messages/types";

type Props = {
  input: ProjectionInput;
  result: Result;
  language: Language;
  text: (message: Message) => string
};

export function formatDecimal(value: string, language: Language): string {
  const [whole = "0", fraction] = value.replace(/^-/, "").split(".");
  const number = new Intl.NumberFormat(language).format(BigInt(whole));

  return `${value.startsWith("-") ? "−" : ""}${number}${fraction === undefined ? "" : `.${fraction}`}`;
}

export function EmptyProjectionResult({ loading, text }: {
  loading: boolean;
  text: Props["text"]
}) {
  return (<>
    <dl className="calculation-metrics">
      <div className="calculation-metric calculation-metric-primary">
        <dt>{text({ id: "ui.jobs.final_balance" })}</dt>
        <dd>{text({ id: "ui.jobs.unavailable_value" })}</dd>
      </div>
      <div className="calculation-metric">
        <dt>{text({ id: "ui.jobs.principal" })}</dt>
        <dd>{text({ id: "ui.jobs.unavailable_value" })}</dd>
      </div>
      <div className="calculation-metric">
        <dt>{text({ id: "ui.jobs.gain" })}</dt>
        <dd>{text({ id: "ui.jobs.unavailable_value" })}</dd>
      </div>
    </dl>
    <div className="calculation-empty-plot"><p className="calculation-empty" role="status">{text({ id: loading ? "ui.loading" : "ui.jobs.no_result" })}</p></div>
  </>);
}

function principalAt(input: ProjectionInput, month: number): string {
  function units(value: string) {
    const [whole = "0", fraction = ""] = value.split(".");
    return BigInt(whole + fraction.padEnd(input.scale, "0"));
  }

  const digits = String(units(input.initial) + units(input.contribution) * BigInt(month)).padStart(input.scale + 1, "0");
  return input.scale ? `${digits.slice(0, -input.scale)}.${digits.slice(-input.scale)}` : digits;
}

function closestPoint(points: Result["points"], month: number): number {
  let low = 0, high = points.length - 1;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (points[middle]!.month < month) low = middle + 1;
    else high = middle;
  }

  return low > 0 && month - points[low - 1]!.month <= points[low]!.month - month ? low - 1 : low;
}

export function ProjectionResult({ input, result, language, text }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const tooltip = useId();

  const final = result.points.at(-1);

  if (!final) return null;

  const assetValues = result.points.map((point) => Number(point.amount));
  const principalValues = result.points.map((point) => Number(input.initial) + Number(input.contribution) * point.month);
  const maximum = Math.max(...assetValues, ...principalValues) || 1;

  const chartX = (month: number) => month / input.months * PROJECTION_CHART.width;
  const chartY = (amount: number) => PROJECTION_CHART.bottom - amount / maximum * PROJECTION_CHART.plotHeight;
  const plot = (values: readonly number[]) => result.points.map((point, index) => `${chartX(point.month)},${chartY(values[index] ?? 0)}`).join(" ");
  const tick = new Intl.NumberFormat(language, { notation: "compact", maximumFractionDigits: PROJECTION_CHART.tickPrecision }).format(maximum);

  const selected = pinned ?? active;
  const point = selected === null ? undefined : result.points[selected];
  const position = point ? point.month / input.months * 100 : 0;
  const legacy = result.points.length !== input.months + 1;

  function pointAt(clientX: number, surface: HTMLDivElement): number | null {
    const rect = surface.getBoundingClientRect();
    return rect.width > 0 ? closestPoint(result.points, Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) * input.months) : null;
  }

  function togglePin(index: number) {
    setActive(index);
    setPinned((current) => current === index ? null : index);
  }

  return (<>
    <dl className="calculation-metrics">
      <div className="calculation-metric calculation-metric-primary">
        <dt>{text({ id: "ui.jobs.final_balance" })}</dt>
        <dd><span className="calculation-number">{formatDecimal(final.amount, language)}</span><small>{result.currency}</small></dd>
      </div>
      <div className="calculation-metric">
        <dt>{text({ id: "ui.jobs.principal" })}</dt>
        <dd><span className="calculation-number">{formatDecimal(result.contributed, language)}</span><small>{result.currency}</small></dd>
      </div>
      <div className="calculation-metric">
        <dt>{text({ id: "ui.jobs.gain" })}</dt>
        <dd data-gain={gainTone(result.gain)}><span className="calculation-number">{formatDecimal(result.gain, language)}</span><small>{result.currency}</small></dd>
      </div>
    </dl>
    <figure className="calculation-figure">
      <div className="calculation-plot">
        <div className="calculation-axis">
          <span>{tick}</span>
          <span>{"0"}</span>
        </div>
        <div className="calculation-plot-surface" tabIndex={0} role="group" aria-label={text({ id: "ui.jobs.trajectory" })} aria-describedby={point ? tooltip : undefined} onPointerMove={(event) => {
          if (pinned !== null) return;

          const index = pointAt(event.clientX, event.currentTarget);
          if (index !== null) setActive(index);
        }} onClick={(event) => {
          const index = pointAt(event.clientX, event.currentTarget);
          if (index !== null) togglePin(index);
        }} onPointerLeave={() => setActive(null)} onFocus={() => setActive((current) => current ?? 0)} onBlur={() => setActive(null)} onKeyDown={(event) => {
          const last = result.points.length - 1;
          const key = event.key;

          if (key === "Escape") {
            setPinned(null);
            setActive(null);
          } else if (key === "Enter" || key === " ") {
            event.preventDefault();
            togglePin(selected ?? 0);
          } else if (key === "Home" || key === "End" || key === "ArrowLeft" || key === "ArrowRight") {
            event.preventDefault();
            const next = key === "Home" ? 0 : key === "End" ? last : Math.max(0, Math.min(last, (selected ?? 0) + (key === "ArrowLeft" ? -1 : 1)));
            setActive(next);
            if (pinned !== null) setPinned(next);
          }
        }}>
          <svg viewBox={`0 0 ${PROJECTION_CHART.width} ${PROJECTION_CHART.height}`} preserveAspectRatio="none" aria-hidden="true">
            <path className="calculation-gridlines" d={[PROJECTION_CHART.top, PROJECTION_CHART.midpoint, PROJECTION_CHART.bottom].map((y) => `M0 ${y}H${PROJECTION_CHART.width}`).join(" ")} vectorEffect="non-scaling-stroke" />
            <polyline className="calculation-principal-line" points={plot(principalValues)} vectorEffect="non-scaling-stroke" />
            <polyline className="calculation-balance-line" points={plot(assetValues)} vectorEffect="non-scaling-stroke" />
            {point && <line className="calculation-crosshair" x1={chartX(point.month)} x2={chartX(point.month)} y1={PROJECTION_CHART.top} y2={PROJECTION_CHART.bottom} vectorEffect="non-scaling-stroke" />}
          </svg>
          {point && <>
            <span className="calculation-point-marker" aria-hidden="true" style={{ left: `${position}%`, top: `${chartY(Number(point.amount)) / PROJECTION_CHART.height * 100}%` }} />
            <div className="calculation-chart-tooltip" id={tooltip} role="tooltip" data-side={point.month < input.months / 2 ? "end" : "start"}>
              <strong>{text({ id: "ui.jobs.elapsed_months" })}{": "}<span className="calculation-number">{point.month}</span></strong>
              <span>{text({ id: "ui.jobs.balance" })}{": "}<span className="calculation-number">{formatDecimal(point.amount, language)}</span>{` ${result.currency}`}</span>
              <span>{text({ id: "ui.jobs.principal" })}{": "}<span className="calculation-number">{formatDecimal(principalAt(input, point.month), language)}</span>{` ${result.currency}`}</span>
              {legacy && <span className="calculation-chart-note">{text({ id: "ui.jobs.legacy_checkpoints" })}</span>}
            </div>
          </>}
        </div>
        <div className="calculation-axis-time">
          <span className="calculation-number">{"0"}</span>
          <span><span className="calculation-number">{input.months}</span>{" "}{text({ id: "ui.jobs.month_unit" })}</span>
        </div>
      </div>
      <figcaption className="calculation-legend">
        <span className="calculation-legend-balance">{text({ id: "ui.jobs.balance" })}</span>
        <span className="calculation-legend-principal">{text({ id: "ui.jobs.principal" })}</span>
        <span>{result.currency}{" · "}{text({ id: "ui.jobs.nominal_gross" })}</span>
      </figcaption>
    </figure>
  </>);
}
