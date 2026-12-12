/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { WINDOWS_POWERSHELL } from "../../../app/desktop/windows-shell";
import distribution from "../../../app/data/distribution/distribution.json";
import { RELEASE_SOURCE } from "../release";
import type { MessageId } from "../../../shared/messages/types";

const { directory, ...scripts } = RELEASE_SOURCE.msiScripts;
export const MSI_UPDATE = Object.freeze({
  extension: `.${distribution.win32.targets.find(({ target }) => target === "msi")!.extension}`,
  scriptDirectory: directory,
  commandTemplate: RELEASE_SOURCE.msiCommandTemplate,
  scripts,
  contexts: [2, 4] as const,
  guid: /^\{[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\}$/iu,
  powerShellPath: WINDOWS_POWERSHELL.path,
  msiexecPath: ["System32", "msiexec.exe"],
  arguments: WINDOWS_POWERSHELL.arguments,
  logSuffix: ".install.log",
  diagnostics: { property: "diagnostic.updates.msi.property", registration: "diagnostic.updates.msi.registration", registrationChanged: "diagnostic.updates.msi.registrationChanged", digest: "diagnostic.updates.msi.digest", identity: "diagnostic.updates.msi.identity" } as const satisfies Record<string, MessageId>
});
