/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { join, win32 } from "node:path";
import { createHash } from "node:crypto";
import { LICENSING, LICENCE_STORAGE, installerReceiptMatches, sameLicence } from "../../config/app/licensing";
import { DESKTOP_PLATFORMS } from "../../config/app/desktop/platform";
import { LANGUAGES } from "../../config/settings/appearance/appearance";
import type { Language } from "../../config/settings/appearance/appearance";
import { STORAGE_DIGEST } from "../../config/storage/contract";
import { ApplicationFailure, diagnosticOf } from "../../config/shared/messages/failure";
import type { Settings } from "../../storage/entry";

export function readInstallerReceipt(userData: string, platform: string, systemRoot: string | undefined, run: (executable: string, args: string[]) => string): string | null {
  const { receipt } = LICENSING;

  try {
    if (platform === DESKTOP_PLATFORMS.windows && systemRoot && win32.isAbsolute(systemRoot)) {
      const output = run(win32.join(systemRoot, ...receipt.registryTool), ["query", `HKCU\\${receipt.registryKey}`, "/v", receipt.registryValue, `/reg:${receipt.registryView}`]);

      for (const line of output.split(/\r?\n/u)) {
        const [name, kind, value, ...rest] = line.trim().split(/\s+/u);
        if (name === receipt.registryValue && kind === "REG_SZ" && value && rest.length === 0) return value;
      }
    } else if (platform === DESKTOP_PLATFORMS.linux) return readFileSync(join(userData, receipt.file), "utf8").trimEnd();
  } catch {
    return null;
  }

  return null;
}

export function createLicenceAcceptance(settings: Settings, resources: string, version: string, nativeReceipt: () => string | null = () => null) {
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
  const installerAccepted = () => installerReceiptMatches(identity, nativeReceipt());
  let pending = !installerAccepted() && (record === null || !sameLicence(record, identity));

  return {
    pending: () => pending,
    acceptedIdentity: (requireInstallerReceipt = false) => pending || (requireInstallerReceipt && !installerAccepted()) ? null : identity,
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
