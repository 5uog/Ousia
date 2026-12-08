/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { IMAGE_TRANSFER_CHUNK_BYTES } from "../../../config/settings/image/binary-transfer";
import { ApplicationFailure } from "../../../config/shared/messages/failure";

export async function readBinaryChunks(byteLength: number, read: (offset: number) => Promise<ArrayBuffer | null>, active: () => boolean = () => true): Promise<ArrayBuffer | null> {
  if (!Number.isSafeInteger(byteLength) || byteLength <= 0) throw new ApplicationFailure({ id: "error.invalid.request" });

  if (!active()) return null;

  let bytes: Uint8Array<ArrayBuffer> | undefined;

  for (let offset = 0; offset < byteLength; offset += IMAGE_TRANSFER_CHUNK_BYTES) {
    const chunk = await read(offset);
    if (!active() || chunk === null) return null;
    if (!(chunk instanceof ArrayBuffer) || chunk.byteLength !== Math.min(IMAGE_TRANSFER_CHUNK_BYTES, byteLength - offset)) throw new ApplicationFailure({ id: "error.invalid.request" });

    if (chunk.byteLength === byteLength) return chunk;

    bytes ??= new Uint8Array(byteLength);
    bytes.set(new Uint8Array(chunk), offset);
  }

  return bytes?.buffer ?? null;
}
