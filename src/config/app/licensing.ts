/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import contract from "./data/licensing.json";
import { LANGUAGES } from "../settings/appearance/appearance";
import type { Language } from "../settings/appearance/appearance";
import type { SettingCodec } from "../settings/definition";
import { SHA256_PATTERN } from "../../constants/identity";
import { SETTING_KEYS } from "../storage/paths";
import { exactRecord } from "../shared/validation";

export const LICENSING = Object.freeze(contract);

export type LicenceIdentity = Readonly<{
  revision: string;
  digests: Record<Language, string>
}>;

export type LicenceRecord = LicenceIdentity & Readonly<{
  language: Language;
  acceptedAt: string;
  applicationVersion: string
}>;

export function isLicenceIdentity(value: unknown): value is LicenceIdentity {
  if (!exactRecord(value, ["revision", "digests"]) || !exactRecord(value.digests, LANGUAGES)) return false;

  const digests = value.digests;
  const validDigests = LANGUAGES.every((language) => {
    const digest = digests[language];
    return typeof digest === "string" && SHA256_PATTERN.test(digest);
  });

  return typeof value.revision === "string" && value.revision.length > 0 && validDigests;
}

export function sameLicence(first: LicenceIdentity, second: LicenceIdentity): boolean {
  return first.revision === second.revision && LANGUAGES.every((language) => first.digests[language] === second.digests[language]);
}

export function installerReceiptMatches(identity: LicenceIdentity, receipt: string | null): boolean {
  const fields = [identity.revision, ...LANGUAGES.map((language) => identity.digests[language])];

  return LANGUAGES.some((language) => [...fields, language].join(LICENSING.receipt.separator) === receipt);
}

function isLicenceRecord(value: unknown): value is LicenceRecord {
  if (!exactRecord(value, ["revision", "digests", "language", "acceptedAt", "applicationVersion"]) || !isLicenceIdentity({ revision: value.revision, digests: value.digests })) return false;

  return LANGUAGES.some((language) => language === value.language) && typeof value.acceptedAt === "string" && Number.isFinite(Date.parse(value.acceptedAt)) && new Date(value.acceptedAt).toISOString() === value.acceptedAt && typeof value.applicationVersion === "string" && value.applicationVersion.length > 0;
}

export const LICENCE_STORAGE: SettingCodec<LicenceRecord | null> = Object.freeze({
  key: SETTING_KEYS.licenceAcceptance,
  defaultValue: null,
  validate: (value): value is LicenceRecord | null => value === null || isLicenceRecord(value),
  restore: (value) => ({ ok: true, value: isLicenceRecord(value) ? value : null })
});
