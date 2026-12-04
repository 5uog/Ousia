/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { ProjectionInput, ProjectionResult as Result } from "../../../config/runtime/contract";
import type { Language } from "../../../config/settings/appearance";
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
      <div className="calculation-metric calculation-metric-primary"><dt>{text({ id: "ui.jobs.final_balance" })}</dt><dd>{"—"}</dd></div>
      <div className="calculation-metric"><dt>{text({ id: "ui.jobs.principal" })}</dt><dd>{"—"}</dd></div>
      <div className="calculation-metric"><dt>{text({ id: "ui.jobs.gain" })}</dt><dd>{"—"}</dd></div>
    </dl>
    <div className="calculation-empty-plot"><p className="calculation-empty" role="status">{text({ id: loading ? "ui.loading" : "ui.jobs.no_result" })}</p></div>
  </>);
}
export function ProjectionResult({ input, result, language, text }: Props) {
  const final = result.points.at(-1);
  if (!final) return null;
  const assetValues = result.points.map((point) => Number(point.amount));
  const principalValues = result.points.map((point) => Number(input.initial) + Number(input.contribution) * point.month);
  const maximum = Math.max(...assetValues, ...principalValues) || 1;
  const plot = (values: readonly number[]) => result.points.map((point, index) => `${point.month / input.months * 1000},${210 - (values[index] ?? 0) / maximum * 200}`).join(" ");
  const tick = new Intl.NumberFormat(language, { notation: "compact", maximumFractionDigits: 1 }).format(maximum);
  return (<>
    <dl className="calculation-metrics">
      <div className="calculation-metric calculation-metric-primary"><dt>{text({ id: "ui.jobs.final_balance" })}</dt><dd>{formatDecimal(final.amount, language)}<small>{result.currency}</small></dd></div>
      <div className="calculation-metric"><dt>{text({ id: "ui.jobs.principal" })}</dt><dd>{formatDecimal(result.contributed, language)}<small>{result.currency}</small></dd></div>
      <div className="calculation-metric"><dt>{text({ id: "ui.jobs.gain" })}</dt><dd>{formatDecimal(result.gain, language)}<small>{result.currency}</small></dd></div>
    </dl>
    <figure className="calculation-figure">
      <div className="calculation-plot">
        <div className="calculation-axis"><span>{tick}</span><span>{"0"}</span></div>
        <svg viewBox="0 0 1000 220" preserveAspectRatio="none" role="img" aria-label={text({ id: "ui.jobs.trajectory" })}>
          <path className="calculation-gridlines" d="M0 10H1000 M0 110H1000 M0 210H1000" vectorEffect="non-scaling-stroke" />
          <polyline className="calculation-principal-line" points={plot(principalValues)} vectorEffect="non-scaling-stroke" />
          <polyline className="calculation-balance-line" points={plot(assetValues)} vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="calculation-axis-time"><span>{"0"}</span><span>{input.months}{" "}{text({ id: "ui.jobs.month_unit" })}</span></div>
      </div>
      <figcaption className="calculation-legend"><span className="calculation-legend-balance">{text({ id: "ui.jobs.balance" })}</span><span className="calculation-legend-principal">{text({ id: "ui.jobs.principal" })}</span><span>{result.currency}{" · "}{text({ id: "ui.jobs.nominal_gross" })}</span></figcaption>
    </figure>
    <details className="calculation-diagnostics">
      <summary>{text({ id: "ui.jobs.trajectory" })}</summary>
      <div className="calculation-series"><table className="job-table"><thead><tr><th scope="col">{text({ id: "ui.jobs.elapsed_months" })}</th><th scope="col">{text({ id: "ui.jobs.balance" })}{` (${result.currency})`}</th></tr></thead><tbody>{result.points.map((point) => (<tr key={point.month}><td>{point.month}</td><td>{formatDecimal(point.amount, language)}</td></tr>))}</tbody></table></div>
    </details>
  </>);
}
