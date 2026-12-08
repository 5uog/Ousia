/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PROTOBUF } from "../../config/perfetto.mjs";

/** @param {number} value */
function varint(value) {
  const bytes = [];
  while (value >= PROTOBUF.continuationBit) {
    bytes.push((value & PROTOBUF.payloadMask) | PROTOBUF.continuationBit);
    value >>>= PROTOBUF.payloadBits;
  }
  bytes.push(value);
  return Buffer.from(bytes);
}

/** @param {number} field @param {number | Buffer | string} value */
export function encodeField(field, value) {
  const numeric = typeof value === "number";
  const tag = varint((field << PROTOBUF.fieldShift) | (numeric ? PROTOBUF.wire.varint : PROTOBUF.wire.bytes));
  if (numeric) return Buffer.concat([tag, varint(value)]);

  const bytes = Buffer.from(value);
  return Buffer.concat([tag, varint(bytes.length), bytes]);
}
