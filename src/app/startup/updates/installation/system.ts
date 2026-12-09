/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { ReleaseAsset } from "../../../../config/settings/updates/release";

export type InstallableUpdate = Readonly<{
  version: string;
  asset: ReleaseAsset;
  path: string;
  signature: string | null
}>;

export type UpdateSystemTool = (executable: string, args: string[], input?: string) => string;
