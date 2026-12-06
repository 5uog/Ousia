/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { GIF_TRANSFER_CHUNK_BYTES } from "../../../config/settings/image/application-icon";
import { ApplicationFailure } from "../../../config/shared/messages/failure";

export async function readBinaryChunks(byteLength: number, read: (offset: number) => Promise<ArrayBuffer | null>, active: () => boolean = () => true): Promise<ArrayBuffer[] | null> {
  if (!Number.isSafeInteger(byteLength) || byteLength <= 0) throw new ApplicationFailure({ id: "error.invalid.request" });

  const chunks: ArrayBuffer[] = [];

  for (let offset = 0; offset < byteLength; offset += GIF_TRANSFER_CHUNK_BYTES) {
    const chunk = await read(offset);
    if (!active() || chunk === null) return null;
    if (!(chunk instanceof ArrayBuffer) || chunk.byteLength !== Math.min(GIF_TRANSFER_CHUNK_BYTES, byteLength - offset)) throw new ApplicationFailure({ id: "error.invalid.request" });

    chunks.push(chunk);
  }

  return chunks;
}
