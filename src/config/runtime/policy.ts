/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import limits from "./data/limits.json";
import layout from "./data/layout.json";

export const WORKER = Object.freeze({ ...limits, ...layout });
export const DECIMAL = Object.freeze({ maximumScale: limits.maximumScale, maximumWholeDigits: 39, radix: 10n });
export const PROJECTION = Object.freeze({ minimumMonths: limits.minimumMonths, maximumMonths: limits.maximumMonths, legacyCheckpointInterval: limits.progressInterval, minimumScale: 0, inputStep: 1, maximumScale: DECIMAL.maximumScale, maximumRateScale: DECIMAL.maximumScale - limits.rateScaleReduction, minimumRatePercent: -100n });
