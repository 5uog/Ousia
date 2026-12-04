/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { Message, MessageId } from "../shared/messages/types";

export type BuildMetadata = Readonly<{
  number: string | null;
  gitCommit: string | null;
  sourceDirty: boolean | null;
  compiledAt: string | null;
}>;

export type BuildInfo = BuildMetadata & Readonly<{
  version: string;
  os: string;
  model: string | null;
  architecture: string;
  electron: string | null;
  node: string;
  chromium: string | null;
  packaged: boolean;
}>;

export const BUILD_INFO_FIELDS = [
  { key: "version", label: "ui.debug.info.version" },
  { key: "number", label: "ui.debug.info.number" },
  { key: "gitCommit", label: "ui.debug.info.commit" },
  { key: "sourceDirty", label: "ui.debug.info.source_dirty" },
  { key: "compiledAt", label: "ui.debug.info.compiled_at" },
  { key: "os", label: "ui.debug.info.os" },
  { key: "model", label: "ui.debug.info.model" },
  { key: "architecture", label: "ui.debug.info.architecture" },
  { key: "electron", label: "ui.debug.info.electron" },
  { key: "node", label: "ui.debug.info.node" },
  { key: "chromium", label: "ui.debug.info.chromium" },
  { key: "packaged", label: "ui.debug.info.packaged" }
] as const satisfies readonly {
  key: keyof BuildInfo;
  label: MessageId
}[];

export function buildInfoRows(info: BuildInfo, text: (message: Message) => string) {
  return BUILD_INFO_FIELDS.map(({ key, label }) => {
    const value = info[key];
    const display = value === null ? text({ id: "ui.debug.unavailable" }) : typeof value === "boolean" ? text({ id: value ? "ui.debug.yes" : "ui.debug.no" }) : value;
    return { key, label: text({ id: label }), value: display };
  });
}
