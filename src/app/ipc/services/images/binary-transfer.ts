/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { IMAGE_TRANSFER_CHUNK_BYTES } from "../../../../config/settings/image/binary-transfer";
import type { BinaryReference, BinaryUpload } from "../../../../config/settings/image/schemas/binary-transfer";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";

type PendingUpload<Target> = {
  transferId: number;
  target: Target;
  revision: number;
  bytes: Uint8Array<ArrayBuffer>;
  received: number
};

export function invalidTransfer(): never {
  throw new ApplicationFailure({ id: "error.invalid.request" });
}

export function createBinaryUpload<Target extends string>(revision: () => number) {
  let pending: PendingUpload<Target> | null = null;

  function cancel(transferId?: number) {
    if (transferId === undefined || pending?.transferId === transferId) pending = null;
  }

  function invalidate() {
    if (pending && pending.revision !== revision()) cancel();
  }

  function upload(value: BinaryUpload<Target>): boolean {
    invalidate();
    if (value.action === "cancel") {
      cancel(value.transferId);
      return true;
    }
    if (value.action === "begin") {
      if (value.revision !== revision()) invalidTransfer();

      cancel();
      pending = { transferId: value.transferId, target: value.target, revision: value.revision, bytes: new Uint8Array(value.byteLength), received: 0 };
      return true;
    }

    if (!pending || pending.transferId !== value.transferId) invalidTransfer();
    if (value.offset !== pending.received || value.data.byteLength === 0 || value.data.byteLength > IMAGE_TRANSFER_CHUNK_BYTES || value.data.byteLength > pending.bytes.byteLength - pending.received) {
      cancel();
      invalidTransfer();
    }

    try {
      pending.bytes.set(new Uint8Array(value.data), pending.received);
      pending.received += value.data.byteLength;
      return true;
    } catch (error) {
      cancel();
      throw error;
    }
  }

  function resolve(reference: BinaryReference, target: Target): ArrayBuffer {
    invalidate();
    if (!pending || pending.transferId !== reference.transferId) invalidTransfer();

    const staged = pending;
    cancel();

    if (staged.target !== target || staged.bytes.byteLength !== reference.byteLength || staged.received !== reference.byteLength) invalidTransfer();
    return staged.bytes.buffer;
  }

  return { upload, resolve, cancel, invalidate };
}

export function readBinaryChunk(data: ArrayBuffer, offset: number): ArrayBuffer {
  if (offset >= data.byteLength) invalidTransfer();
  return data.slice(offset, offset + IMAGE_TRANSFER_CHUNK_BYTES);
}
