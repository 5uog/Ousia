/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { formatMonthDuration } from "../../client/regional/projection-format";

import { Money } from "./money";
import { useContext } from "react";
import { RegionalContext } from "../../client/regional/context";
import { useId, useState } from "react";
import { formatDecimal } from "../../client/regional/decimal-format";
import { DEFAULT_REGIONAL } from "../../../config/settings/regional/preferences";
import { currencyLabel, formatMoney } from "../../client/regional/money-format";
import { projectionGeometry, principalAt } from "../../client/calculation/chart-geometry";
import { gainTone } from "../../client/calculation/gain-tone";
import { PROJECTION_CHART } from "../../../config/ui/calculation/chart";
import { PERCENT_FACTOR } from "../../../constants/units";
import type { ProjectionInput, ProjectionResult as Result } from "../../../config/runtime/schemas/contract";
import type { Language } from "../../../config/settings/appearance/appearance";
import type { Message } from "../../../config/shared/messages/types";

type Props = {
  input: ProjectionInput;
  result: Result;
  language: Language;
  text: (message: Message) => string
};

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

export function ProjectionResult({ input, result, language, text }: Props) {
  const regional = useContext(RegionalContext);
  const [active, setActive] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const tooltip = useId();

  const final = result.points.at(-1);

  if (!final) return null;

  const { chartX, chartY, plot, assetValues, principalValues, maximum, maximumAmount, pointAt } = projectionGeometry(input, result);
  const defaultAxis = regional.grouping === DEFAULT_REGIONAL.grouping && regional.moneyPrecision === DEFAULT_REGIONAL.moneyPrecision && regional.moneyUnit === DEFAULT_REGIONAL.moneyUnit && regional.currencyFormat === DEFAULT_REGIONAL.currencyFormat && regional.positiveSign === DEFAULT_REGIONAL.positiveSign && regional.zeroFormat === DEFAULT_REGIONAL.zeroFormat && regional.scientific === DEFAULT_REGIONAL.scientific;
  const axisDisplay = defaultAxis ? null : formatMoney(maximumAmount, result.currency, language, regional);
  const tick = axisDisplay?.amount ?? new Intl.NumberFormat(language, { notation: "compact", maximumFractionDigits: PROJECTION_CHART.tickPrecision }).format(maximum);

  const selected = pinned ?? active;
  const point = selected === null ? undefined : result.points[selected];
  const position = point ? point.month / input.months * PERCENT_FACTOR : 0;
  const legacy = result.points.length !== input.months + 1;

  function togglePin(index: number) {
    setActive(index);
    setPinned((current) => current === index ? null : index);
  }

  return (<>
    <dl className="calculation-metrics">
      <div className="calculation-metric calculation-metric-primary">
        <dt>{text({ id: "ui.jobs.final_balance" })}</dt>
        <dd><Money value={final.amount} currency={result.currency} language={language} metric /></dd>
      </div>
      <div className="calculation-metric">
        <dt>{text({ id: "ui.jobs.principal" })}</dt>
        <dd><Money value={result.contributed} currency={result.currency} language={language} metric /></dd>
      </div>
      <div className="calculation-metric">
        <dt>{text({ id: "ui.jobs.gain" })}</dt>
        <dd data-gain={gainTone(result.gain)}><Money value={result.gain} currency={result.currency} language={language} metric /></dd>
      </div>
    </dl>
    <figure className="calculation-figure">
      <div className="calculation-plot">
        <div className="calculation-axis">
          <span>{tick}{axisDisplay && <small> {axisDisplay.unit}</small>}</span>
          <span>{formatDecimal("0", language, regional, regional.moneyPrecision)}</span>
        </div>
        <div className="calculation-plot-surface" tabIndex={0} role="group" aria-label={text({ id: "ui.jobs.trajectory" })} aria-describedby={point ? tooltip : undefined} onPointerMove={(event) => {
          if (pinned !== null) return;

          const index = pointAt(event.clientX, event.currentTarget.getBoundingClientRect());
          if (index !== null) setActive(index);
        }} onClick={(event) => {
          const index = pointAt(event.clientX, event.currentTarget.getBoundingClientRect());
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
            <span className="calculation-point-marker" aria-hidden="true" style={{ left: `${position}%`, top: `${chartY(Number(point.amount)) / PROJECTION_CHART.height * PERCENT_FACTOR}%` }} />
            <div className="calculation-chart-tooltip" id={tooltip} role="tooltip" data-side={point.month < input.months / 2 ? "end" : "start"}>
              <strong>{text({ id: "ui.jobs.elapsed_months" })}{": "}<span className="calculation-number">{formatDecimal(String(point.month), language, regional)}</span></strong>
              <span>{text({ id: "ui.jobs.balance" })}{": "}<Money value={point.amount} currency={result.currency} language={language} /></span>
              <span>{text({ id: "ui.jobs.principal" })}{": "}<Money value={principalAt(input, point.month)} currency={result.currency} language={language} /></span>
              {legacy && <span className="calculation-chart-note">{text({ id: "ui.jobs.legacy_checkpoints" })}</span>}
            </div>
          </>}
        </div>
        <div className="calculation-axis-time">
          <span className="calculation-number">{formatDecimal("0", language, regional)}</span>
          <span><span className="calculation-number">{formatMonthDuration(input.months, language, regional)}</span></span>
        </div>
      </div>
      <figcaption className="calculation-legend">
        <span className="calculation-legend-balance">{text({ id: "ui.jobs.balance" })}</span>
        <span className="calculation-legend-principal">{text({ id: "ui.jobs.principal" })}</span>
        <span>{currencyLabel(result.currency, language, regional)}{" · "}{text({ id: "ui.jobs.nominal_gross" })}</span>
      </figcaption>
    </figure>
  </>);
}
