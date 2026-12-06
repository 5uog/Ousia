/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord } from "../shared/validation";
import type { ParameterlessMessageId } from "../shared/messages/types";
import type { SettingLocation } from "./definition";

export interface PresentationValues {
  statusBar: boolean;
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

const VALIDATORS = { statusBar: isBoolean } satisfies { [K in keyof PresentationValues]: (value: unknown) => value is PresentationValues[K] };
export const PRESENTATION_FIELDS = Object.keys(VALIDATORS) as (keyof PresentationValues)[];
export type PresentationField = keyof PresentationValues;
export const DEFAULT_PRESENTATION: Readonly<PresentationValues> = Object.freeze({ statusBar: false });
export const PRESENTATION_LOCATIONS = {
  statusBar: { category: "interface", section: "auxiliary" }
} as const satisfies Record<PresentationField, SettingLocation>;
export const PRESENTATION_LABELS = { statusBar: "ui.interface.statusBar" } as const satisfies Record<PresentationField, ParameterlessMessageId>;

export function presentationTarget(key: PresentationField) {
  return `presentation-${key}`;
}

export function isPresentationValues(value: unknown): value is PresentationValues {
  return exactRecord(value, PRESENTATION_FIELDS) && PRESENTATION_FIELDS.every((key) => VALIDATORS[key](value[key]));
}

export function samePresentation(left: PresentationValues, right: PresentationValues): boolean {
  return PRESENTATION_FIELDS.every((key) => left[key] === right[key]);
}

export type PresentationObservation = { [K in PresentationField]: PresentationValues[K] | null };

export function isPresentationObservation(value: unknown): value is PresentationObservation {
  return exactRecord(value, PRESENTATION_FIELDS) && PRESENTATION_FIELDS.every((key) => value[key] === null || VALIDATORS[key](value[key]));
}
