/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createContext } from "react";
import { DEFAULT_REGIONAL } from "../../../config/settings/regional/preferences";

export const RegionalContext = createContext(DEFAULT_REGIONAL);
