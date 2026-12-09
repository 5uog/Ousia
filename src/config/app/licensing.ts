/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import contract from "./data/licensing.json";
import { LANGUAGES } from "../settings/appearance/appearance";
import type { Language } from "../settings/appearance/appearance";
import type { SettingCodec } from "../settings/definition";
import { SHA256_PATTERN } from "../storage/contract";
import { SETTING_KEYS } from "../storage/paths";
import { exactRecord } from "../shared/validation";

export const LICENSING = Object.freeze(contract);

export type LicenceRecord = Readonly<{
  revision: string;
  digests: Record<Language, string>;
  language: Language;
  acceptedAt: string;
  applicationVersion: string
}>;

function isLicenceRecord(value: unknown): value is LicenceRecord {
  if (!exactRecord(value, ["revision", "digests", "language", "acceptedAt", "applicationVersion"]) || !exactRecord(value.digests, LANGUAGES)) return false;

  const digests = value.digests;
  const validDigests = LANGUAGES.every((language) => {
    const digest = digests[language];
    return typeof digest === "string" && SHA256_PATTERN.test(digest);
  });

  return typeof value.revision === "string" && value.revision.length > 0 && validDigests && LANGUAGES.some((language) => language === value.language) && typeof value.acceptedAt === "string" && Number.isFinite(Date.parse(value.acceptedAt)) && new Date(value.acceptedAt).toISOString() === value.acceptedAt && typeof value.applicationVersion === "string" && value.applicationVersion.length > 0;
}

export const LICENCE_STORAGE: SettingCodec<LicenceRecord | null> = Object.freeze({
  key: SETTING_KEYS.licenceAcceptance,
  defaultValue: null,
  validate: (value): value is LicenceRecord | null => value === null || isLicenceRecord(value),
  restore: (value) => ({ ok: true, value: isLicenceRecord(value) ? value : null })
});
