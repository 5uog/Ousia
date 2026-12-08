/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { Language } from "../settings/appearance/appearance";
import { LANGUAGES } from "../settings/appearance/appearance";
import terminal from "./data/terminal.json";

export function terminalLanguage(value: string | undefined, fallback: Language): Language {
  return LANGUAGES.find((language) => language === value) ?? fallback;
}

export const TERMINAL_LANGUAGE_ENVIRONMENT = terminal.languageEnvironment;
