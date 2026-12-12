/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { JSON_ESCAPE_BYTES_PER_CHARACTER } from "../../../constants/splash-image";
import { GIF_LIMITS } from "../image/application-icon";

const CROP_METADATA_MAX_BYTES = 1024;
export const MAX_SPLASH_METADATA_BYTES = GIF_LIMITS.maxNameLength * JSON_ESCAPE_BYTES_PER_CHARACTER + CROP_METADATA_MAX_BYTES;
