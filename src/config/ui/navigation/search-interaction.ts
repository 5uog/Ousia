/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { NAMED_KEYS } from "../../settings/operation/shortcut-keys";

const resultButtonClass = "search-result-button";
export const SEARCH_INTERACTION = Object.freeze({ resultButtonClass, resultButtonSelector: `.${resultButtonClass}` });
export const SEARCH_KEYS = Object.freeze({ submit: "Enter", dismiss: "Escape", next: "ArrowDown", previous: "ArrowUp" } as const satisfies Record<string, keyof typeof NAMED_KEYS>);
