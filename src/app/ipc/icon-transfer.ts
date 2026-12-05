/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { GIF_TRANSFER_CHUNK_BYTES } from "../../config/settings/application-icon";
import type { IconCommand, IconPreview, IconPreviewDescriptor, IconRead, IconUpload, IconWireCommand } from "../../config/settings/application-icon";
import { ApplicationFailure } from "../../config/shared/messages/failure";

type Upload = {
  byteLength: number;
  received: number;
  chunks: ArrayBuffer[]
};

function invalidTransfer(): never {
  throw new ApplicationFailure({ id: "error.invalid.request" });
}

export function createIconTransfer(preview: () => IconPreview | null) {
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

  function resolve(command: IconWireCommand): IconCommand {
    const staged = pending;
    cancel();
    if (command.action === "select") return command;
    if (!command.animation) return { action: "save", pngDataUrl: command.pngDataUrl, animation: null };

    const { byteLength, ...descriptor } = command.animation;
    if (!staged || staged.byteLength !== byteLength || staged.received !== byteLength) invalidTransfer();

    const bytes = new Uint8Array(byteLength);
    let offset = 0;
    for (const chunk of staged.chunks) {
      bytes.set(new Uint8Array(chunk), offset);
      offset += chunk.byteLength;
    }

    return {
      action: "save",
      pngDataUrl: command.pngDataUrl,
      animation: { ...descriptor, data: bytes.buffer }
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
    if (!current?.animation || current.revision !== value.revision || value.offset >= current.animation.data.byteLength) invalidTransfer();
    return current.animation.data.slice(value.offset, value.offset + GIF_TRANSFER_CHUNK_BYTES);
  }

  return { upload, resolve, describe, read, cancel };
}
