/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { LICENSING, LICENCE_STORAGE, sameLicence } from "../../config/app/licensing";
import { LANGUAGES } from "../../config/settings/appearance/appearance";
import type { Language } from "../../config/settings/appearance/appearance";
import { STORAGE_DIGEST } from "../../config/storage/contract";
import { ApplicationFailure, diagnosticOf } from "../../config/shared/messages/failure";
import type { Settings } from "../../storage/entry";

export function createLicenceAcceptance(settings: Settings, resources: string, version: string) {
  const path = (language: Language) => join(resources, LICENSING.directory, LICENSING.documents[language]);

  function read(language: Language) {
    try {
      const bytes = readFileSync(path(language));
      const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (!text.trim()) throw new ApplicationFailure({ id: "error.licence.document" });

      return { text, digest: createHash(STORAGE_DIGEST.algorithm).update(bytes).digest(STORAGE_DIGEST.encoding) };
    } catch (error) {
      if (error instanceof ApplicationFailure) throw error;
      throw new ApplicationFailure({ id: "error.licence.document" }, diagnosticOf(error));
    }
  }

  const documents = { en: read("en"), ja: read("ja") };
  const digests = { en: documents.en.digest, ja: documents.ja.digest };
  const identity = { revision: LICENSING.revision, digests };
  const record = settings.readTyped(LICENCE_STORAGE);
  let pending = record === null || !sameLicence(record, identity);

  return {
    pending: () => pending,
    acceptedIdentity: () => pending ? null : identity,
    document: (language: Language) => documents[language].text,
    path,
    accept(language: Language) {
      if (!pending) return;
      if (!LANGUAGES.every((item) => read(item).digest === digests[item])) throw new ApplicationFailure({ id: "error.licence.document" });

      settings.writeTyped(LICENCE_STORAGE, { ...identity, language, acceptedAt: new Date().toISOString(), applicationVersion: version });
      pending = false;
    }
  };
}

export type LicenceAcceptance = ReturnType<typeof createLicenceAcceptance>;
