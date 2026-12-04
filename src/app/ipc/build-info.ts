/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { app, clipboard } from "electron";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { APP_FILES } from "../../config/app/paths";
import { DESKTOP_PLATFORMS } from "../../config/app/platform";
import { buildInfoRows } from "../../config/app/build-info";
import type { BuildInfo, BuildMetadata } from "../../config/app/build-info";
import { isRecord } from "../../config/shared/validation";
import { translate } from "../../config/shared/messages/catalog";
import type { Language } from "../../config/settings/appearance";

const MODEL_PROBE = Object.freeze({
  timeout: 5000,
  windows: {
    command: "powershell.exe",
    args: ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", "[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); (Get-CimInstance -ClassName Win32_ComputerSystem).Model"]
  },
  mac: {
    command: "sysctl",
    args: ["-n", "hw.model"]
  },
  linux: "/sys/devices/virtual/dmi/id/product_name"
});
const execute = promisify(execFile);

async function model(): Promise<string | null> {
  try {
    if (process.platform === DESKTOP_PLATFORMS.linux) return (await readFile(MODEL_PROBE.linux, "utf8")).trim() || null;

    const probe = process.platform === DESKTOP_PLATFORMS.windows ? MODEL_PROBE.windows : process.platform === DESKTOP_PLATFORMS.mac ? MODEL_PROBE.mac : null;
    if (!probe) return null;

    const { stdout } = await execute(probe.command, probe.args, { encoding: "utf8", timeout: MODEL_PROBE.timeout, windowsHide: true });
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

async function metadata(): Promise<BuildMetadata> {
  const empty = { number: null, gitCommit: null, sourceDirty: null, compiledAt: null };
  try {
    const data: unknown = JSON.parse(await readFile(join(__dirname, APP_FILES.buildInfo), "utf8"));
    if (!isRecord(data)) return empty;

    return { number: typeof data.number === "string" ? data.number : null, gitCommit: typeof data.gitCommit === "string" ? data.gitCommit : null, sourceDirty: typeof data.sourceDirty === "boolean" ? data.sourceDirty : null, compiledAt: typeof data.compiledAt === "string" ? data.compiledAt : null };
  } catch {
    return empty;
  }
}

async function collectBuildInfo(): Promise<BuildInfo> {
  const [build, deviceModel] = await Promise.all([metadata(), model()]);
  return { ...build, version: app.getVersion(), os: `${process.platform} ${process.getSystemVersion()}`, model: deviceModel, architecture: process.arch, electron: process.versions.electron ?? null, node: process.versions.node, chromium: process.versions.chrome ?? null, packaged: app.isPackaged };
}

let observation: Promise<BuildInfo> | undefined;

export function readBuildInfo(): Promise<BuildInfo> {
  return observation ??= collectBuildInfo();
}

export async function copyBuildInfo(language: Language): Promise<boolean> {
  const info = await readBuildInfo();
  const lines = buildInfoRows(info, (message) => translate(language, message)).map(({ label, value }) => `${label}: ${value}`);
  clipboard.writeText(lines.join("\n"));
  return true;
}
