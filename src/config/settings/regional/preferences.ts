/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SETTING_KEYS } from "../../storage/paths";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import type { ParameterlessMessageId } from "../../shared/messages/types";
import { INITIAL_SETTING_REVISION } from "../definition";
import type { SettingDefinition, StoredSetting } from "../definition";
import type { SettingsSectionId } from "../../ui/navigation/settings-categories";
import { DECIMAL } from "../../runtime/contract";

export const REGIONAL_CATEGORY = "regional" as const;
export const LOCAL_TIME_ZONE = "local";
export const UTC_TIME_ZONE = "UTC";
const TIME_ZONES = Object.freeze([...new Set([LOCAL_TIME_ZONE, UTC_TIME_ZONE, ...Intl.supportedValuesOf("timeZone")])]);
const PRECISIONS = ["source", ...Array.from({ length: DECIMAL.maximumScale + 1 }, (_, index) => String(index))];

export const REGIONAL_FIELDS = {
  dateFormat: {
    section: "datetime",
    defaultValue: "locale",
    options: ["locale", "slash", "iso"]
  },
  timeFormat: {
    section: "datetime",
    defaultValue: "locale",
    options: ["locale", "h12", "h24"]
  },
  timeZone: { section: "datetime", defaultValue: "local", options: TIME_ZONES },
  grouping: {
    section: "numbers",
    defaultValue: "comma",
    options: ["comma", "space", "none"]
  },
  moneyPrecision: { section: "numbers", defaultValue: "source", options: PRECISIONS },
  percentPrecision: { section: "numbers", defaultValue: "source", options: PRECISIONS },
  moneyUnit: {
    section: "currency",
    defaultValue: "base",
    options: ["base", "tenThousands", "millions", "auto"]
  },
  currencyFormat: {
    section: "currency",
    defaultValue: "code",
    options: ["code", "symbol", "name"]
  },
  negativeFormat: {
    section: "numbers",
    defaultValue: "minus",
    options: ["minus", "parentheses", "triangle"]
  },
  positiveSign: {
    section: "numbers",
    defaultValue: "hidden",
    options: ["hidden", "shown"]
  },
  zeroFormat: {
    section: "numbers",
    defaultValue: "precision",
    options: ["precision", "integer", "fixed", "dash"]
  },
  scientific: {
    section: "numbers",
    defaultValue: "never",
    options: ["never", "auto", "always"]
  }
} as const;
export type RegionalField = keyof typeof REGIONAL_FIELDS;
export const REGIONAL_FIELD_IDS = Object.freeze(Object.keys(REGIONAL_FIELDS) as RegionalField[]);
export type RegionalValues = Readonly<Record<RegionalField, string>>;
export type RegionalLabel = Extract<ParameterlessMessageId, `ui.regional.${string}`>;
export const regionalTarget = (field: RegionalField) => `regional-${field}`;
export const regionalLabel = (field: RegionalField): RegionalLabel => `ui.regional.${field}`;
export const regionalHelp = (field: RegionalField): RegionalLabel => `ui.regional.${field}.help`;

export function regionalOptionLabel(field: RegionalField, value: string): RegionalLabel | null {
  if (field === "timeZone" && value !== LOCAL_TIME_ZONE && value !== UTC_TIME_ZONE) return null;
  if (field === "moneyPrecision" && value !== "source") return null;
  if (field === "percentPrecision" && value !== "source") return null;
  return `ui.regional.option.${field}.${value}` as RegionalLabel;
}

export const REGIONAL_SECTIONS = [...new Set(REGIONAL_FIELD_IDS.map((field): SettingsSectionId<typeof REGIONAL_CATEGORY> => REGIONAL_FIELDS[field].section))];
export const DEFAULT_REGIONAL = Object.freeze(Object.fromEntries(REGIONAL_FIELD_IDS.map((field) => [field, REGIONAL_FIELDS[field].defaultValue])) as RegionalValues);

export function isRegionalField(value: unknown): value is RegionalField {
  return REGIONAL_FIELD_IDS.some((field) => field === value);
}

function isTimeZone(value: string): boolean {
  if (TIME_ZONES.includes(value)) return true;
  if (!value.includes("/")) return false;

  try {
    new Intl.DateTimeFormat(undefined, { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function isRegionalOption(field: RegionalField, value: unknown): value is string {
  if (typeof value !== "string") return false;
  return field === "timeZone" ? isTimeZone(value) : (REGIONAL_FIELDS[field].options as readonly string[]).includes(value);
}

export function regionalOptions(field: RegionalField, selected: string): readonly string[] {
  const options: readonly string[] = REGIONAL_FIELDS[field].options;
  return options.includes(selected) ? options : [...options, selected];
}

export type RegionalChange = Readonly<{
  expectedRevision: number;
  field: RegionalField;
  value: string
}>;

export function isRegionalChange(value: unknown): value is RegionalChange {
  return exactRecord(value, ["expectedRevision", "field", "value"]) && isNonnegativeInteger(value.expectedRevision) && isRegionalField(value.field) && isRegionalOption(value.field, value.value);
}

function regionalDefinition(field: RegionalField): SettingDefinition<string> {
  const definition = REGIONAL_FIELDS[field];
  const validate = (value: unknown): value is string => isRegionalOption(field, value);

  return Object.freeze<SettingDefinition<string>>({
    key: `${SETTING_KEYS.regionalPreferencePrefix}-${field}`,
    defaultValue: definition.defaultValue,
    version: 1,
    location: { category: REGIONAL_CATEGORY, section: definition.section },
    timing: "immediate",
    earlyStartup: false,
    importable: true,
    resettable: true,
    validate,
    restore: (value) => validate(value) ? { ok: true, value } : { ok: false },
    migrate: () => ({ ok: false })
  });
}

export const REGIONAL_DEFINITIONS = Object.freeze(Object.fromEntries(REGIONAL_FIELD_IDS.map((field) => [field, regionalDefinition(field)])) as Record<RegionalField, SettingDefinition<string>>);
export type RegionalRecords = Readonly<Record<RegionalField, StoredSetting<string>>>;
export type RegionalSnapshot = Readonly<{
  records: RegionalRecords;
  revision: number;
  effectiveRevision: number | null
}>;

export function regionalValues(records: RegionalRecords): RegionalValues {
  return Object.freeze(Object.fromEntries(REGIONAL_FIELD_IDS.map((field) => [field, records[field].value])) as RegionalValues);
}

export const INITIAL_REGIONAL: RegionalSnapshot = Object.freeze({ records: Object.freeze(Object.fromEntries(REGIONAL_FIELD_IDS.map((field) => [
    field,
    { version: REGIONAL_DEFINITIONS[field].version, revision: INITIAL_SETTING_REVISION, value: DEFAULT_REGIONAL[field] }
  ])) as RegionalRecords), revision: INITIAL_SETTING_REVISION, effectiveRevision: null });
