/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { GIF_TRANSFER_CHUNK_BYTES } from "../../../config/settings/image/application-icon";
import type { IconCommand, IconPreview, IconPreviewDescriptor, IconRead, IconUpload, IconWireCommand } from "../../../config/settings/image/application-icon";
import { ApplicationFailure } from "../../../config/shared/messages/failure";

type Upload = {
  byteLength: number;
  received: number;
  chunks: ArrayBuffer[]
};

function invalidTransfer(): never {
  throw new ApplicationFailure({ id: "error.invalid.request" });
}

export function createBinaryUpload() {
  let pending: Upload | null = null;

  function cancel() {
    pending = null;
  }

  function upload(value: IconUpload): boolean {
    if (value.action === "begin") {
      pending = {
        byteLength: value.byteLength,
        received: 0,
        chunks: []
      };
    } else if (value.action === "append") {
      if (!pending || value.offset !== pending.received || value.data.byteLength > pending.byteLength - pending.received) {
        cancel();
        invalidTransfer();
      }

      pending.chunks.push(value.data);
      pending.received += value.data.byteLength;
    } else cancel();
    return true;
  }

  function resolve(byteLength: number): ArrayBuffer {
    const staged = pending;
    cancel();
    if (!staged || staged.byteLength !== byteLength || staged.received !== byteLength) invalidTransfer();

    const bytes = new Uint8Array(byteLength);
    let offset = 0;
    for (const chunk of staged.chunks) {
      bytes.set(new Uint8Array(chunk), offset);
      offset += chunk.byteLength;
    }

    return bytes.buffer;
  }

  return { upload, resolve, cancel };
}

export function readBinaryChunk(data: ArrayBuffer, offset: number): ArrayBuffer {
  if (offset >= data.byteLength) invalidTransfer();
  return data.slice(offset, offset + GIF_TRANSFER_CHUNK_BYTES);
}

export function createIconTransfer(preview: () => IconPreview | null) {
  const staged = createBinaryUpload();

  function resolve(command: IconWireCommand): IconCommand {
    if (command.action === "select" || !command.animation) {
      staged.cancel();
      return command.action === "select" ? command : { action: "save", pngDataUrl: command.pngDataUrl, animation: null };
    }

    const { byteLength, ...descriptor } = command.animation;
    return {
      action: "save",
      pngDataUrl: command.pngDataUrl,
      animation: { ...descriptor, data: staged.resolve(byteLength) }
    };
  }

  function describe(): IconPreviewDescriptor | null {
    const value = preview();
    if (!value) return null;

    const { revision, pngDataUrl, animation } = value;
    if (!animation) return { revision, pngDataUrl, animation: null };

    const { data, ...descriptor } = animation;

    return {
      revision,
      pngDataUrl,
      animation: { ...descriptor, byteLength: data.byteLength }
    };
  }

  function read(value: IconRead): ArrayBuffer {
    const current = preview();
    if (!current?.animation || current.revision !== value.revision) invalidTransfer();
    return readBinaryChunk(current.animation.data, value.offset);
  }

  return { upload: staged.upload, resolve, describe, read, cancel: staged.cancel };
}
