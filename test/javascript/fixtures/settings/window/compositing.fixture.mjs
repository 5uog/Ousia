/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const compositingCases = {
  settingsCompositing: { existing: /** @type {const} */ ("ExistingFeature<Trial:parameter/value"), emptyWriteCount: 0, expectedWriteCount: 1, join: ",", trialSuffix: "<Trial:parameter/value" }
};
