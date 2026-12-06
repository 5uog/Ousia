/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { GIF_TRANSFER_CHUNK_BYTES } from "../../../config/settings/image/application-icon";
import type { IconUpload } from "../../../config/settings/image/application-icon";
import type { Result } from "../../../config/ipc/contract";
import { reportClientFailure } from "../state/transport";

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
