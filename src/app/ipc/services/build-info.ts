/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { app, clipboard } from "electron";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { APP_FILES } from "../../../config/app/paths";
import { buildInfoRows, parseBuildMetadata } from "../../../config/app/build-info";
import type { BuildInfo, BuildMetadata } from "../../../config/app/build-info";
import { CONTRACT_VERSION } from "../../../config/ipc/channels";
import { WORKER } from "../../../config/runtime/contract";
import type { Runtime } from "../../../runtime/entry";
import { translate } from "../../../config/shared/messages/catalog";
import type { Language } from "../../../config/settings/appearance/appearance";

async function metadata(): Promise<BuildMetadata> {
  try {
    const data: unknown = JSON.parse(await readFile(join(__dirname, APP_FILES.buildInfo), "utf8"));
    return parseBuildMetadata(data);
  } catch {
    return parseBuildMetadata(null);
  }
}

function workerDigest(identity: Runtime["identity"]): string | null {
  try {
    return identity();
  } catch {
    return null;
  }
}

async function collectBuildInfo(identity: Runtime["identity"]): Promise<BuildInfo> {
  const build = await metadata();
  const versions = process.versions;
  const systemVersion = process.getSystemVersion();
  const workerSha256 = workerDigest(identity);

  return { ...build, version: app.getVersion(), os: `${process.platform} ${systemVersion}`, architecture: process.arch, electron: versions.electron ?? null, node: versions.node, chromium: versions.chrome ?? null, v8: versions.v8 ?? null, sqlite: versions.sqlite ?? null, workerSha256, workerProtocol: WORKER.protocolVersion, ipcVersion: String(CONTRACT_VERSION), packaged: app.isPackaged };
}

export function createBuildInfo(identity: Runtime["identity"]) {
  let observation: Promise<BuildInfo> | undefined;

  function read(): Promise<BuildInfo> {
    return observation ??= collectBuildInfo(identity);
  }

  async function copy(language: Language): Promise<boolean> {
    const info = await read();
    const lines = buildInfoRows(info, (message) => translate(language, message)).map(({ label, value }) => `${label}: ${value}`);

    clipboard.writeText(lines.join("\n"));
    return true;
  }

  return { read, copy };
}
