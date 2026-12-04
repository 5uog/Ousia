/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { app, clipboard } from "electron";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { APP_FILES } from "../../config/app/paths";
import { buildInfoRows } from "../../config/app/build-info";
import type { BuildInfo, BuildMetadata } from "../../config/app/build-info";
import { isRecord } from "../../config/shared/validation";
import { translate } from "../../config/shared/messages/catalog";
import type { Language } from "../../config/settings/appearance";

async function metadata(): Promise<BuildMetadata> {
  const empty = { gitCommit: null, sourceDirty: null, compiledAt: null };
  try {
    const data: unknown = JSON.parse(await readFile(join(__dirname, APP_FILES.buildInfo), "utf8"));
    if (!isRecord(data)) return empty;

    return { gitCommit: typeof data.gitCommit === "string" ? data.gitCommit : null, sourceDirty: typeof data.sourceDirty === "boolean" ? data.sourceDirty : null, compiledAt: typeof data.compiledAt === "string" ? data.compiledAt : null };
  } catch {
    return empty;
  }
}

async function collectBuildInfo(): Promise<BuildInfo> {
  const build = await metadata();

  return { ...build, version: app.getVersion(), os: `${process.platform} ${process.getSystemVersion()}`, architecture: process.arch, electron: process.versions.electron ?? null, node: process.versions.node, chromium: process.versions.chrome ?? null, packaged: app.isPackaged };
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
