/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord, isNonnegativeInteger } from "../../../shared/validation";
import { IMAGE_TRANSFER_CHUNK_BYTES } from "../binary-transfer";

export type BinaryReference = Readonly<{
  transferId: number;
  byteLength: number
}>;

export type BinaryUpload<Target extends string> = ({
  action: "begin";
  target: Target;
  revision: number;
  byteLength: number
} | {
  action: "append";
  offset: number;
  data: ArrayBuffer
} | {
  action: "cancel"
}) & Readonly<{
  transferId: number
}>;

export function isBinaryReference(value: unknown): value is BinaryReference {
  return exactRecord(value, ["transferId", "byteLength"]) && isNonnegativeInteger(value.transferId) && isNonnegativeInteger(value.byteLength) && value.byteLength > 0;
}

export function isBinaryUpload(input: unknown, validTarget: (target: unknown) => boolean): boolean {
  if (exactRecord(input, ["action", "transferId"])) return input.action === "cancel" && isNonnegativeInteger(input.transferId);
  if (exactRecord(input, ["action", "transferId", "byteLength", "target", "revision"])) return input.action === "begin" && isNonnegativeInteger(input.transferId) && isNonnegativeInteger(input.revision) && validTarget(input.target) && isNonnegativeInteger(input.byteLength) && input.byteLength > 0;
  return exactRecord(input, ["action", "transferId", "offset", "data"]) && input.action === "append" && isNonnegativeInteger(input.transferId) && isNonnegativeInteger(input.offset) && input.data instanceof ArrayBuffer && input.data.byteLength > 0 && input.data.byteLength <= IMAGE_TRANSFER_CHUNK_BYTES;
}
