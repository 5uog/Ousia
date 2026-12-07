/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { fixtureContext } from "./context.fixture.mjs";

const { STAGES: stages, STAGE_NUMBER_WIDTH: width, CURRENT_STAGE: current } = fixtureContext().stage;
export { stages as STAGES, width as STAGE_NUMBER_WIDTH, current as CURRENT_STAGE };
