/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const SEARCH_MATCHING = Object.freeze({ normalization: "NFKC", katakanaStart: 0x30a1, katakanaEnd: 0x30f6, kanaOffset: 0x60, minimumFuzzyLength: 3, minimumEditBudget: 1, editLengthRatio: 0.25, exactRank: 0, substringRank: 1, editCost: 1 } as const);
