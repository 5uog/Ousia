/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { Storage } from "../../../storage/entry";
import { REGIONAL_PREFERENCES, isRegionalChange, regionalLabel, regionalOptionLabel } from "../../../config/settings/regional/preferences";
import type { RegionalChange, RegionalField, RegionalSnapshot } from "../../../config/settings/regional/preferences";
import { ApplicationFailure } from "../../../config/shared/messages/failure";
import type { Message } from "../../../config/shared/messages/types";

export function createRegionalSettings(settings: Storage["settings"]) {
  let record = settings.readVersioned(REGIONAL_PREFERENCES);
  let effectiveRevision: number | null = null;
  const pending = new Map<RegionalField, string>();

  function parameters(field: RegionalField, value: string) {
    const label = regionalOptionLabel(field, value);
    return { setting: { id: regionalLabel(field) }, value: label === null ? value : { id: label } };
  }

  return {
    snapshot: (): RegionalSnapshot => ({ record, effectiveRevision }),
    change(change: RegionalChange): Message<"log.regional.saved"> | null {
      if (!isRegionalChange(change)) throw new ApplicationFailure({ id: "error.invalid.request" });
      if (change.expectedRevision !== record.revision) throw new ApplicationFailure({ id: "error.settings.conflict" });
      if (record.value[change.field] === change.value) return null;

      record = settings.writeVersioned(REGIONAL_PREFERENCES, record.revision, { ...record.value, [change.field]: change.value });
      pending.set(change.field, change.value);
      return { id: "log.regional.saved", params: parameters(change.field, change.value) };
    },
    clearObservation(): boolean {
      if (effectiveRevision === null) return false;

      effectiveRevision = null;
      return true;
    },
    observe(revision: number): Message<"log.regional.applied">[] | null {
      if (revision !== record.revision || effectiveRevision === revision) return null;

      effectiveRevision = revision;
      const messages: Message<"log.regional.applied">[] = [...pending].map(([field, value]) => ({ id: "log.regional.applied", params: parameters(field, value) }));
      pending.clear();
      return messages;
    }
  };
}

export type RegionalSettings = ReturnType<typeof createRegionalSettings>;
