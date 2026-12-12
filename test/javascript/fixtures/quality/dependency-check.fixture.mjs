/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { writeSync } from "node:fs";
import { exit } from "node:process";
import { fixtureContext } from "./context.fixture.mjs";

const { errorMarker, dependencyFailure } = fixtureContext();
if (dependencyFailure) writeSync(2, errorMarker);
exit(dependencyFailure);
