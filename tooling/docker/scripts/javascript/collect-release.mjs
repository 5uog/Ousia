/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { RELEASE_WORKFLOW } from "../../../build/config/release.mjs";
import { collectReleaseTarget } from "../../../build/src/distribution/release-bundle.mjs";

await collectReleaseTarget(RELEASE_WORKFLOW.input);
