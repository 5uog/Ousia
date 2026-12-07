/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { join, win32 } from "node:path";
import { MSI_UPDATE } from "../../../../../../config/settings/updates/platforms/msi";
import { translate } from "../../../../../../config/shared/messages/catalog";
import type { Language } from "../../../../../../config/settings/appearance/appearance";
import { PRODUCT } from "../../../../../../config/app/paths";
import { isRecord } from "../../../../../../config/shared/validation";
import { ApplicationFailure } from "../../../../../../config/shared/messages/failure";
import type { InstallableUpdate, UpdateSystemTool } from "../../system";

export type MsiInstallation = Readonly<{
  productCode: string;
  upgradeCode: string;
  context: (typeof MSI_UPDATE.contexts)[number]
}>;

function powerShell(systemRoot: string) {
  if (!win32.isAbsolute(systemRoot)) throw new ApplicationFailure({ id: "error.updates.apply" });
  return win32.join(systemRoot, ...MSI_UPDATE.powerShellPath);
}

function command(appRoot: string, data: object, operation: "query" | "install", language: Language): string[] {
  const diagnostics = Object.fromEntries(Object.entries(MSI_UPDATE.diagnostics).map(([key, id]) => [key, translate(language, { id })]));
  const encoded = Buffer.from(JSON.stringify({ ...data, diagnostics })).toString("base64");
  const directory = join(appRoot, MSI_UPDATE.scriptDirectory);
  const registration = readFileSync(join(directory, MSI_UPDATE.scripts.registration), "utf8");
  const script = readFileSync(join(directory, MSI_UPDATE.scripts[operation]), "utf8");

  // PowerShell cannot read files within Electron's ASAR. Keep the script sources inside the integrity-protected application archive.
  const source = `& {\n${registration}\n${script}\n} '${encoded}'`;
  return [...MSI_UPDATE.arguments, Buffer.from(source, "utf16le").toString("base64")];
}

export function installedMsi(executable: string, systemRoot: string, run: UpdateSystemTool, appRoot: string, language: Language): MsiInstallation | null {
  try {
    const value: unknown = JSON.parse(run(powerShell(systemRoot), command(appRoot, { name: PRODUCT.name, executable }, "query", language)));
    if (!isRecord(value) || typeof value.productCode !== "string" || !MSI_UPDATE.guid.test(value.productCode) || typeof value.upgradeCode !== "string" || !MSI_UPDATE.guid.test(value.upgradeCode)) return null;
    const context = MSI_UPDATE.contexts.find((candidate) => candidate === value.context);
    if (context === undefined) return null;

    return { productCode: value.productCode, upgradeCode: value.upgradeCode, context };
  } catch {
    return null;
  }
}

export function msiLaunchArguments(update: InstallableUpdate, installation: MsiInstallation, executable: string, systemRoot: string, restart: boolean, appRoot: string, language: Language) {
  if (!update.asset.digest) throw new ApplicationFailure({ id: "error.updates.apply" });
  const data = { ...installation, name: PRODUCT.name, executable, path: update.path, digest: update.asset.digest, log: `${update.path}${MSI_UPDATE.logSuffix}`, msiexec: win32.join(systemRoot, ...MSI_UPDATE.msiexecPath), restart };
  return { executable: powerShell(systemRoot), args: command(appRoot, data, "install", language) };
}
