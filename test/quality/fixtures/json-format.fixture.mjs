/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";

export const jsonFormatCases = {
  validJson: readFileSync(new URL("./json/separate-objects.json.fixture", import.meta.url), "utf8"),
  validJsonc: readFileSync(new URL("./json/valid.jsonc.fixture", import.meta.url), "utf8"),
  duplicateJson: () => [readFileSync(new URL("./json/duplicate.json.invalid", import.meta.url), "utf8"), readFileSync(new URL("./json/nested-duplicate.json.invalid", import.meta.url), "utf8"), readFileSync(new URL("./json/escaped-duplicate.json.invalid", import.meta.url), "utf8"), readFileSync(new URL("./json/duplicate-array-member.json.invalid", import.meta.url), "utf8")],
  duplicateJsonc: readFileSync(new URL("./json/duplicate.jsonc.invalid", import.meta.url), "utf8"),
  malformedJson: readFileSync(new URL("./json/malformed.json.invalid", import.meta.url), "utf8"),
  duplicateKey: "key"
};
