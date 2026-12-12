/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { writeSync } from "node:fs";
import { exit } from "node:process";
import { fixtureContext } from "./context.fixture.mjs";

const { outputMarker, errorMarker, payloadBytes, eslintFailure } = fixtureContext();
writeSync(1, outputMarker + "x".repeat(payloadBytes));
writeSync(2, errorMarker);
exit(eslintFailure);
