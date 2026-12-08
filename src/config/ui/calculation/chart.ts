/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

const width = 1000;
const height = 220;
const verticalInset = 10;

export const PROJECTION_CHART = Object.freeze({ width, height, top: verticalInset, bottom: height - verticalInset, plotHeight: height - 2 * verticalInset, midpoint: height / 2, tickPrecision: 1, emptyMaximum: 1 });
