/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { root, load } from "./runtime.fixture.mjs";

const { RENDERER_OPERATION, CONTRACT_VERSION, IPC, SPLASH_IPC, SPLASH_PRESENTATION } = load(join(root, "src/constants/ipc.js"));
const { RENDERER_OPERATIONS } = load(join(root, "src/config/ipc/data/renderer-operation-labels.js"));
const { isRequest } = load(join(root, "src/config/ipc/schemas/validation.js"));
const { isErrorId } = load(join(root, "src/config/jobs/schemas/validation.js"));

export { RENDERER_OPERATION, RENDERER_OPERATIONS, CONTRACT_VERSION, IPC, isRequest, SPLASH_IPC, SPLASH_PRESENTATION, isErrorId };
