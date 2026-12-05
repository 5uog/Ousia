/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord, isNonnegativeInteger, isRecord } from "../shared/validation";
import type { ParameterlessMessageId } from "../shared/messages/types";

export const UI_SCALE = Object.freeze({ minimum: 75, maximum: 200, initial: 100, step: 1 });

export interface InterfaceValues {
  uiScale: number;
}

export const INTERFACE_FIELDS = ["uiScale"] as const satisfies readonly (keyof InterfaceValues)[];
export type InterfaceField = (typeof INTERFACE_FIELDS)[number];
export const DEFAULT_INTERFACE: Readonly<InterfaceValues> = Object.freeze({ uiScale: UI_SCALE.initial });
export const INTERFACE_LOCATION = { category: "interface", section: "typography" } as const;
export const INTERFACE_LABELS = { uiScale: "ui.interface.uiScale" } as const satisfies Record<InterfaceField, ParameterlessMessageId>;

export function isUiScale(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= UI_SCALE.minimum && value <= UI_SCALE.maximum;
}

export function isInterfaceValues(value: unknown): value is InterfaceValues {
  return exactRecord(value, INTERFACE_FIELDS) && isUiScale(value.uiScale);
}

export function restoreInterface(value: unknown): InterfaceValues | null {
  if (!isRecord(value)) return null;

  const restored = { ...DEFAULT_INTERFACE, ...value };
  return isInterfaceValues(restored) ? restored : null;
}

export function sameInterface(left: InterfaceValues, right: InterfaceValues): boolean {
  return INTERFACE_FIELDS.every((key) => left[key] === right[key]);
}

export type InterfaceObservation = Readonly<{
  revision: number;
  values: { [K in InterfaceField]: InterfaceValues[K] | null }
}>;

export function isInterfaceObservation(value: unknown): value is InterfaceObservation {
  if (!exactRecord(value, ["revision", "values"]) || !isNonnegativeInteger(value.revision) || !exactRecord(value.values, INTERFACE_FIELDS)) return false;

  return value.values.uiScale === null || isUiScale(value.values.uiScale);
}
