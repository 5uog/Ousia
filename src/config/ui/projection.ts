/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const PROJECTION_DEFAULT_MONTHLY_RATE = (Math.expm1(Math.log1p(0.05) / 12) * 100).toFixed(8);
