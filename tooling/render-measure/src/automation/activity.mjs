/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SCENARIO } from "../../config/contract.mjs";
import { AUTOMATION } from "../../config/automation.mjs";

function inInterval(timeNs, observations) {
  if (!timeNs || !observations.measurementStartNs || !observations.measurementEndNs) return false;
  const time = BigInt(timeNs);
  return time >= BigInt(observations.measurementStartNs) && time <= BigInt(observations.measurementEndNs);
}

function changes(values) {
  let increase = 0, decrease = 0;
  for (let index = 1; index < values.length; index += 1) {
    if (values[index] > values[index - 1]) increase += 1;
    else if (values[index] < values[index - 1]) decrease += 1;
  }
  return { distinct: new Set(values).size, increase, decrease };
}

/** @param {string} name @param {any} observations @param {string | null} [edge] */
export function scenarioActivity(name, observations, edge = null) {
  if (!observations) return { state: "missing" };
  if (name === SCENARIO.search) {
    const actions = (observations.actions ?? []).filter((action) => inInterval(action.timeNs, observations));
    const valid = actions.filter(({ result }) => result?.after?.focus === AUTOMATION.searchTarget && result.after.visible && result.after.scrollTop !== result.before?.scrollTop);
    return { state: valid.length > 0 && valid.length === actions.length ? "observed" : "insufficient-activity", attempts: actions.length, valid: valid.length };
  }
  if (name === SCENARIO.scroll) {
    const actions = (observations.actions ?? []).filter((action) => inInterval(action.timeNs, observations));
    const positions = changes(actions.map(({ result }) => result?.top).filter(Number.isFinite));
    const observed = (observations.renderer?.samples ?? []).filter(({ type }) => type === "scroll");
    return { state: positions.increase > 0 && positions.decrease > 0 && observed.length > 0 ? "observed" : "insufficient-activity", positions, rendererEvents: observed.length };
  }
  if (name === SCENARIO.programmaticResize || name === SCENARIO.nativeResize) {
    const events = (observations.main ?? []).filter((event) => inInterval(event.timeNs, observations));
    const bounds = events.filter(({ type }) => type === "resize").map(({ boundsDip }) => boundsDip).filter(Boolean);
    const width = changes(bounds.map(({ width }) => width)), height = changes(bounds.map(({ height }) => height));
    const horizontal = !edge || edge.includes("left") || edge.includes("right");
    const vertical = !edge || edge.includes("top") || edge.includes("bottom");
    const observedAxis = (axis) => axis.increase > 0 && axis.decrease > 0;
    const nativeRequests = events.filter(({ type, details }) => type === "will-resize" && (!edge || details?.edge === edge)).length;
    const nativeRequired = name === SCENARIO.nativeResize;
    const nativeObserved = !nativeRequired || (nativeRequests > 0 && observations.nativeDrag?.state === "completed" && observations.nativeDrag.edge === edge);
    const dimensionsObserved = (!horizontal || observedAxis(width)) && (!vertical || observedAxis(height));
    return { state: dimensionsObserved && nativeObserved ? "observed" : "insufficient-activity", width, height, nativeRequests, resizeEvents: bounds.length, edge, nativeInput: observations.nativeDrag?.state ?? null };
  }
  return { state: "not-applicable" };
}
