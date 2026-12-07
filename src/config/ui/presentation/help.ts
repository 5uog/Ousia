/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { POPUP_LAYOUT } from "./popup";

export const HELP_LAYOUT = Object.freeze({ event: "ousia:contextual-help", ...POPUP_LAYOUT, maxWidth: 320, minimumDimension: 1, dismissMs: 180, scrollStep: 24 });
