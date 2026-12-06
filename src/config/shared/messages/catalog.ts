/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import en from "../../ui/data/ui-en.json";
import ja from "../../ui/data/ui-ja.json";
import diagnosticEn from "./data/diagnostic-en.json";
import diagnosticJa from "./data/diagnostic-ja.json";
import type { Language } from "../../settings/appearance/appearance";
import type { Catalog, ErrorId, LocalizedParameter, Message } from "./types";

const catalogs: Record<Language, Catalog> = {
  en: { ...en, ...diagnosticEn },
  ja: { ...ja, ...diagnosticJa }
};

export function translate(language: Language, message: Message): string {
  const template = catalogs[language][message.id] ?? catalogs[language]["ui.unknown"];
  const parameters: Record<string, string | number | LocalizedParameter> = message.params ?? {};

  return template.replace(/\{(\w+)\}/gu, (_, name: string) => {
    const value = parameters[name];
    return typeof value === "object" ? translate(language, value) : String(value ?? "");
  });
}

export function failureDiagnostic(language: Language, reason: Message<ErrorId>, detail?: string): string {
  const explanation = translate(language, reason);
  return detail ? `${explanation}\n${detail}` : explanation;
}
