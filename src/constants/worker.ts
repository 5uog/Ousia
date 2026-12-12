/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import protocol from "./data/worker-protocol.json";
import errorIdentifiers from "./data/worker-errors.json";
import roundingIdentifiers from "./data/worker-rounding.json";

export const WORKER_VERSION = protocol.protocolVersion;

export const ROUNDING_MODES = Object.freeze(Object.keys(roundingIdentifiers) as (keyof typeof roundingIdentifiers)[]);
export const WORKER_FIELDS = Object.freeze({ error: 1, progress: 3, scalarResult: 3, projectionHeader: 4, projectionPoint: 2, minimumProjectionPoints: 2 });
export const WORKER_ERRORS = Object.freeze(Object.keys(errorIdentifiers) as (keyof typeof errorIdentifiers)[]);
