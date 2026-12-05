/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { GIF_TRANSFER_CHUNK_BYTES } from "../../config/settings/application-icon";
import type { IconUpload } from "../../config/settings/application-icon";
import type { Result } from "../../config/ipc/contract";
import { ApplicationFailure } from "../../config/shared/messages/failure";
import { reportClientFailure } from "./transport";

type Upload = (value: IconUpload) => Promise<Result<boolean>>;

export async function sendBinary<T>(data: ArrayBuffer, upload: Upload, commit: (byteLength: number) => Promise<Result<T>>): Promise<Result<T>> {
  try {
    const begin = await upload({ action: "begin", byteLength: data.byteLength });
    if (!begin.ok) return begin;

    for (let offset = 0; offset < data.byteLength; offset += GIF_TRANSFER_CHUNK_BYTES) {
      const chunk = await upload({ action: "append", offset, data: data.slice(offset, offset + GIF_TRANSFER_CHUNK_BYTES) });
      if (!chunk.ok) return chunk;
    }

    return await commit(data.byteLength);
  } finally {
    await upload({ action: "cancel" }).catch(reportClientFailure);
  }
}

export async function readBinaryChunks(byteLength: number, read: (offset: number) => Promise<Result<ArrayBuffer>>, active: () => boolean): Promise<ArrayBuffer[] | null> {
  if (!Number.isSafeInteger(byteLength) || byteLength <= 0) throw new ApplicationFailure({ id: "error.invalid.request" });

  const chunks: ArrayBuffer[] = [];
  for (let offset = 0; offset < byteLength; offset += GIF_TRANSFER_CHUNK_BYTES) {
    const result = await read(offset);
    if (!active() || !result.ok) return null;
    if (!(result.value instanceof ArrayBuffer) || result.value.byteLength !== Math.min(GIF_TRANSFER_CHUNK_BYTES, byteLength - offset)) throw new ApplicationFailure({ id: "error.invalid.request" });

    chunks.push(result.value);
  }

  return chunks;
}
