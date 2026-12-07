/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { writeSync } from "node:fs";
import { fixtureContext } from "./context.fixture.mjs";

const { outputMarker } = fixtureContext();
writeSync(1, `${outputMarker} ${process.argv.slice(2).join(" ")}`);
