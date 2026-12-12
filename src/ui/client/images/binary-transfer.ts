/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { IMAGE_TRANSFER_CHUNK_BYTES } from "../../../config/settings/image/binary-transfer";
import type { BinaryReference, BinaryUpload } from "../../../config/settings/image/schemas/binary-transfer";
import type { Result } from "../../../config/ipc/schemas/contract";
import { reportClientFailure } from "../state/transport";

type Upload<Target extends string> = (value: BinaryUpload<Target>) => Promise<Result<boolean>>;
let transferSequence = 0;

export async function sendBinary<T, Target extends string>(data: ArrayBuffer, target: Target, revision: number, upload: Upload<Target>, commit: (reference: BinaryReference) => Promise<Result<T>>): Promise<Result<T>> {
  const transferId = ++transferSequence;
  try {
    const begin = await upload({ action: "begin", target, revision, transferId, byteLength: data.byteLength });
    if (begin.ok === false) return begin;

    for (let offset = 0; offset < data.byteLength; offset += IMAGE_TRANSFER_CHUNK_BYTES) {
      const chunk = await upload({ action: "append", transferId, offset, data: data.slice(offset, offset + IMAGE_TRANSFER_CHUNK_BYTES) });
      if (chunk.ok === false) return chunk;
    }

    return await commit({ transferId, byteLength: data.byteLength });
  } finally {
    await upload({ action: "cancel", transferId }).catch(reportClientFailure);
  }
}
