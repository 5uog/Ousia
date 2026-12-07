/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { MEASUREMENT_NATIVE_ROOT, MEASUREMENT_NATIVE_PACKAGE } from "../../repository/config/paths.mjs";

export const NATIVE_DRAG = Object.freeze({ executableName: `${MEASUREMENT_NATIVE_PACKAGE}.exe`, buildDirectory: `${MEASUREMENT_NATIVE_ROOT}/target`, buildDiagnostics: "native-drag-build.json", preflightDirectory: "preflight", preflightDurationMs: 2500, focusTimeoutMs: 5000, nativeProcess: "drag-process.json", nativeReady: "drag-ready.json", nativeGo: "drag-go", nativeStop: "drag-stop", nativeOutput: "drag.json", nativeStderr: "drag.stderr.txt", dragAmplitudePx: 84, dragStepPx: 4, dragIntervalMs: 16, dragStartTimeoutMs: 180000, dragHitScanPx: 24, dragSettleMs: 120, dragTimeoutMs: 10000 });
