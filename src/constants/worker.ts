/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import protocol from "./data/worker-protocol.json";

export const WORKER_VERSION = protocol.protocolVersion;

export const ROUNDING_MODES = ["half_even", "toward_zero", "floor", "ceiling"] as const;
export const WORKER_FIELDS = Object.freeze({ error: 1, progress: 3, scalarResult: 3, projectionHeader: 4, projectionPoint: 2, minimumProjectionPoints: 2 });
export const WORKER_ERRORS = ["malformed", "version", "unknown_operation", "invalid_decimal", "overflow", "currency_mismatch", "non_finite", "reference_mismatch"] as const;
