/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { lstatSync } from "node:fs";
import { dirname, join } from "node:path";
import { PRODUCT } from "../../../../../config/app/paths";
import { NSIS_UPDATE } from "../../../../../config/settings/updates/platforms/nsis";

export function installedNsis(executable: string): boolean {
  try {
    const uninstaller = NSIS_UPDATE.uninstallerTemplate.replace("${productName}", PRODUCT.name);
    return lstatSync(join(dirname(executable), uninstaller)).isFile();
  } catch {
    return false;
  }
}

export function nsisLaunchArguments(restart: boolean): string[] {
  return [...NSIS_UPDATE.arguments, ...(restart ? [NSIS_UPDATE.restartArgument] : [])];
}
