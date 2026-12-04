/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export type FileState = "prepared" | "moved" | "committed";
export type FileRecord = Readonly<{
  id: string;
  kind: string;
  relative_path: string;
  size_bytes: number;
  sha256: string;
  origin: string;
  created_at: string;
  state: FileState
}>;

export type FileInput = Readonly<{
  kind: string;
  origin: string
}> & (Readonly<{
  data: Uint8Array
}> | Readonly<{
  sourcePath: string
}>);

export type PendingFile = FileRecord & Readonly<{
  temporary_path: string;
  stage: Exclude<FileState, "committed">
}>;
export const FILE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;
export const SHA256_PATTERN = /^[0-9a-f]{64}$/u;

export const STORAGE_DIGEST = Object.freeze({ algorithm: "sha256", encoding: "hex" } as const);
