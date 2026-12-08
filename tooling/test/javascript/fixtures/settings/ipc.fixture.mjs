/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { root, load } from "./runtime.fixture.mjs";

const { RENDERER_OPERATION } = load(join(root, "src/config/ipc/operations/renderer-operation.js"));

const { CONTRACT_VERSION, IPC, SPLASH_IPC, SPLASH_PRESENTATION } = load(join(root, "src/config/ipc/channels.js"));

const { isRequest } = load(join(root, "src/config/ipc/validation.js"));

const { isErrorId } = load(join(root, "src/config/jobs/validation.js"));

export { RENDERER_OPERATION, CONTRACT_VERSION, IPC, isRequest, SPLASH_IPC, SPLASH_PRESENTATION, isErrorId };
