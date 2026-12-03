/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { CONTRACT_VERSION, IPC } from "./channels";
import type { ApplicationIconState, IconCommand, IconPreview } from "../settings/application-icons";
import type { Appearance } from "../settings/appearance";
import type { LogEntry } from "../event-stream/entry";
import type { Page } from "../ui/navigation";
import type { ErrorId, Message } from "../shared/messages/types";

export type Snapshot = Readonly<{
  product: string;
  version: string;
  appearance: Readonly<Appearance>;
  applicationIcon: ApplicationIconState;
  page: Page;
  unread: number;
  revision: number;
  logs: readonly LogEntry[];
  logRevision: number
}>;
export type Result<T> = {
  version: typeof CONTRACT_VERSION;
  ok: true;
  value: T
} | {
  version: typeof CONTRACT_VERSION;
  ok: false;
  error: Message<ErrorId>
};
export type Operation = Exclude<keyof typeof IPC, "changed">;
export type Input = {
  snapshot: null;
  ready: null;
  appearance: Appearance;
  applicationIcon: IconCommand;
  iconPreview: null;
  navigate: Page;
  restart: null;
  quit: null;
  exportLogs: null;
  reportClientFailure: null
};
export type Output = {
  snapshot: Snapshot;
  ready: boolean;
  appearance: Snapshot;
  applicationIcon: Snapshot;
  iconPreview: IconPreview | null;
  navigate: Snapshot;
  restart: boolean;
  quit: boolean;
  exportLogs: boolean;
  reportClientFailure: boolean
};
export type Request<K extends Operation> = {
  version: typeof CONTRACT_VERSION;
  input: Input[K]
};
export type ChangeEvent = {
  version: typeof CONTRACT_VERSION;
  value: Snapshot
};
export interface DesktopApi {
  snapshot(): Promise<Result<Snapshot>>;
  ready(): Promise<Result<boolean>>;
  setAppearance(value: Appearance): Promise<Result<Snapshot>>;
  setApplicationIcon(command: IconCommand): Promise<Result<Snapshot>>;
  iconPreview(): Promise<Result<IconPreview | null>>;
  navigate(page: Page): Promise<Result<Snapshot>>;
  restart(): Promise<Result<boolean>>;
  quit(): Promise<Result<boolean>>;
  exportLogs(): Promise<Result<boolean>>;
  reportClientFailure(): Promise<Result<boolean>>;
  subscribe(listener: (snapshot: Snapshot) => void): () => void;
}

export interface SplashApi {
  logo(): Promise<string>;
  ready(success: boolean): void;
}
