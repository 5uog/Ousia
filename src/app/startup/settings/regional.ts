/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { INITIAL_SETTING_REVISION } from "../../../config/settings/definition";
import type { Storage } from "../../../storage/entry";
import { REGIONAL_DEFINITIONS, REGIONAL_FIELD_IDS, isRegionalChange, regionalLabel, regionalOptionLabel } from "../../../config/settings/regional/preferences";
import type { RegionalChange, RegionalField, RegionalRecords, RegionalSnapshot } from "../../../config/settings/regional/preferences";
import { ApplicationFailure } from "../../../config/shared/messages/failure";
import type { Message } from "../../../config/shared/messages/types";

export function createRegionalSettings(settings: Storage["settings"]) {
  let records = Object.fromEntries(REGIONAL_FIELD_IDS.map((field) => [field, settings.readVersioned(REGIONAL_DEFINITIONS[field])])) as RegionalRecords;
  let revision = INITIAL_SETTING_REVISION;
  let effectiveRevision: number | null = null;
  const pending = new Map<RegionalField, string>();

  function parameters(field: RegionalField, value: string) {
    const label = regionalOptionLabel(field, value);
    return {
      setting: { id: regionalLabel(field) },
      value: label === null ? value : { id: label }
    };
  }

  return {
    snapshot: (): RegionalSnapshot => ({ records, revision, effectiveRevision }),
    change(change: RegionalChange): Message<"log.regional.saved"> | null {
      if (!isRegionalChange(change)) throw new ApplicationFailure({ id: "error.invalid.request" });
      const record = records[change.field];
      if (change.expectedRevision !== record.revision || revision === Number.MAX_SAFE_INTEGER) throw new ApplicationFailure({ id: "error.settings.conflict" });
      if (record.value === change.value) return null;

      const next = settings.writeVersioned(REGIONAL_DEFINITIONS[change.field], record.revision, change.value);
      records = { ...records, [change.field]: next };
      revision += 1;
      pending.set(change.field, change.value);
      return { id: "log.regional.saved", params: parameters(change.field, change.value) };
    },
    clearObservation(): boolean {
      if (effectiveRevision === null) return false;

      effectiveRevision = null;
      return true;
    },
    observe(observedRevision: number): Message<"log.regional.applied">[] | null {
      if (observedRevision !== revision || effectiveRevision === observedRevision) return null;

      effectiveRevision = observedRevision;
      const messages: Message<"log.regional.applied">[] = [...pending].map(([field, value]) => ({ id: "log.regional.applied", params: parameters(field, value) }));
      pending.clear();
      return messages;
    }
  };
}

export type RegionalSettings = ReturnType<typeof createRegionalSettings>;
