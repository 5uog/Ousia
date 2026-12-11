/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { Level } from "./logging";
import type { ErrorId, LogId, Message } from "../shared/messages/types";

export const LOG_SOURCES = ["main", "ipc", "renderer", "native"] as const;
export type LogSource = (typeof LOG_SOURCES)[number];
export const LOG_SOURCE_LABELS = { main: "ui.log.source.main", ipc: "ui.log.source.ipc", renderer: "ui.log.source.renderer", native: "ui.log.source.native" } as const;

export type LogDiagnostic = string | Readonly<{
  chunk: string
}>;

export type DiagnosticPart = Readonly<{
  text: string;
  level: Level
}>;

export type LogEntry = Readonly<{
  id: string;
  message: Message<LogId | ErrorId>;
  level: Level;
  source: LogSource;
  timestamp: number;
  revision: number;
  count: number;
  diagnostic?: string;
  diagnosticParts?: readonly DiagnosticPart[];
}>;

export const DEFAULT_LOG_SOURCE: LogSource = "main";

export type LogAppender = (message: Message<LogId | ErrorId>, level?: Level, diagnostic?: LogDiagnostic, source?: LogSource) => void;
