/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const CALENDAR_DATE_OPTIONS: Intl.DateTimeFormatOptions = Object.freeze({ year: "numeric", month: "2-digit", day: "2-digit" });
export const LOCALIZED_DATE_OPTIONS: Intl.DateTimeFormatOptions = Object.freeze({ year: "numeric", month: "numeric", day: "numeric" });
export const CLOCK_OPTIONS: Intl.DateTimeFormatOptions = Object.freeze({ hour: "2-digit", minute: "2-digit", second: "2-digit" });
export const DATE_SEPARATORS = Object.freeze({ iso: "-", slash: "/" });
export const CLOCK_CYCLES = Object.freeze({ h12: "h12", h24: "h23" } as const);
