/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { scaledInteger } from "../../../config/runtime/helpers/decimal-conversion";
import type { ProjectionInput, ProjectionResult as Result } from "../../../config/runtime/schemas/contract";
import { PROJECTION_CHART } from "../../../config/ui/calculation/chart";

export function principalAt(input: ProjectionInput, month: number): string {
  const digits = String(scaledInteger(input.initial, input.scale) + scaledInteger(input.contribution, input.scale) * BigInt(month)).padStart(input.scale + 1, "0");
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

export function projectionGeometry(input: ProjectionInput, result: Result) {
  const assetValues = result.points.map((point) => Number(point.amount));
  const principalValues = result.points.map((point) => Number(input.initial) + Number(input.contribution) * point.month);
  const maximum = Math.max(...assetValues, ...principalValues) || PROJECTION_CHART.emptyMaximum;
  const exactMaximum = result.points.reduce((current, point) => scaledInteger(point.amount, input.scale) > scaledInteger(current, input.scale) ? point.amount : current, principalAt(input, input.months));
  const maximumAmount = scaledInteger(exactMaximum, input.scale) === 0n ? String(PROJECTION_CHART.emptyMaximum) : exactMaximum;

  const chartX = (month: number) => month / input.months * PROJECTION_CHART.width;
  const chartY = (amount: number) => PROJECTION_CHART.bottom - amount / maximum * PROJECTION_CHART.plotHeight;
  const plot = (values: readonly number[]) => result.points.map((point, index) => `${chartX(point.month)},${chartY(values[index] ?? 0)}`).join(" ");

  function pointAt(clientX: number, rect: Pick<DOMRect, "left" | "width">): number | null {
    return rect.width > 0 ? closestPoint(result.points, Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) * input.months) : null;
  }

  return { chartX, chartY, plot, assetValues, principalValues, maximum, maximumAmount, pointAt };
}
