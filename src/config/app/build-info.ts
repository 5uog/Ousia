/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { Message, MessageId } from "../shared/messages/types";
import { isRecord } from "../shared/validation";
import { GIT_OBJECT_ID_PATTERN } from "../../constants/identity";

export type BuildMetadata = Readonly<{
  gitCommit: string | null;
  sourceDirty: boolean | null;
  compiledAt: string | null;
}>;

export type BuildInfo = BuildMetadata & Readonly<{
  version: string;
  os: string;
  architecture: string;
  electron: string | null;
  node: string;
  chromium: string | null;
  v8: string | null;
  sqlite: string | null;
  workerSha256: string | null;
  workerProtocol: string;
  ipcVersion: string;
  packaged: boolean;
}>;

export const BUILD_INFO_FIELDS = [
  { key: "version", label: "ui.debug.info.version" },
  { key: "gitCommit", label: "ui.debug.info.commit" },
  { key: "sourceDirty", label: "ui.debug.info.source_dirty" },
  { key: "compiledAt", label: "ui.debug.info.compiled_at" },
  { key: "os", label: "ui.debug.info.os" },
  { key: "architecture", label: "ui.debug.info.architecture" },
  { key: "electron", label: "ui.debug.info.electron" },
  { key: "node", label: "ui.debug.info.node" },
  { key: "chromium", label: "ui.debug.info.chromium" },
  { key: "v8", label: "ui.debug.info.v8" },
  { key: "sqlite", label: "ui.debug.info.sqlite" },
  { key: "workerSha256", label: "ui.debug.info.worker_sha256" },
  { key: "workerProtocol", label: "ui.debug.info.worker_protocol" },
  { key: "ipcVersion", label: "ui.debug.info.ipc_version" },
  { key: "packaged", label: "ui.debug.info.packaged" }
] as const satisfies readonly {
  key: keyof BuildInfo;
  label: MessageId
}[];

export function parseBuildMetadata(data: unknown): BuildMetadata {
  const empty = { gitCommit: null, sourceDirty: null, compiledAt: null };
  if (!isRecord(data)) return empty;

  const gitCommit = typeof data.gitCommit === "string" && GIT_OBJECT_ID_PATTERN.test(data.gitCommit) ? data.gitCommit : null;
  const sourceDirty = gitCommit !== null && typeof data.sourceDirty === "boolean" ? data.sourceDirty : null;
  const compiledAt = typeof data.compiledAt === "string" && Number.isFinite(Date.parse(data.compiledAt)) && new Date(data.compiledAt).toISOString() === data.compiledAt ? data.compiledAt : null;
  return { gitCommit, sourceDirty, compiledAt };
}

export function buildInfoRows(info: BuildInfo, text: (message: Message) => string) {
  return BUILD_INFO_FIELDS.flatMap(({ key, label }) => {
    const value = info[key];
    if (value === null || (typeof value === "string" && !value.trim())) return [];

    const display = typeof value === "boolean" ? text({ id: value ? "ui.debug.yes" : "ui.debug.no" }) : value;
    return [
      { key, label: text({ id: label }), value: display }
    ];
  });
}
