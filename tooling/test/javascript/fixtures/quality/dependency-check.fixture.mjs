/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { writeSync } from "node:fs";
import { fixtureContext } from "./context.fixture.mjs";

const { errorMarker, dependencyFailure } = fixtureContext();
if (dependencyFailure) writeSync(2, errorMarker);
process.exitCode = dependencyFailure;
