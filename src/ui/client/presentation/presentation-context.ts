/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createContext } from "react";
import { DEFAULT_PRESENTATION } from "../../../config/settings/interface/presentation";

export const PresentationContext = createContext({ ...DEFAULT_PRESENTATION, motionEnabled: DEFAULT_PRESENTATION.uiAnimations, ambientMotionAllowed: true });
