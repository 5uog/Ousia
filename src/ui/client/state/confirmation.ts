/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { desktop, reportClientFailure } from "./transport";
import type { RendererConfirmationAction } from "../../../config/app/desktop/dialog";

export async function confirmAction(action: RendererConfirmationAction): Promise<boolean | null> {
  try {
    const result = await desktop.confirmAction(action);
    return result.ok ? result.value : null;
  } catch (error) {
    reportClientFailure(error);
    return null;
  }
}
