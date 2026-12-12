/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const cargoExecutionCases = {
  setup: { extension: "" },

  cargoExecution: { failing: "--eval", expectedReadFileSync: /** @type {const} */ ("x") }
};
