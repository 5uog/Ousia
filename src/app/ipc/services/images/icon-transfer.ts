/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createBinaryUpload, invalidTransfer, readBinaryChunk } from "./binary-transfer";
import type { IconCommand, IconPreview, IconPreviewDescriptor, IconRead, IconWireCommand } from "../../../../config/settings/image/application-icon";

export function createIconTransfer(preview: () => IconPreview | null, revision: () => number) {
  const staged = createBinaryUpload<"icon">(revision);

  function resolve(command: IconWireCommand): IconCommand {
    if (command.action === "select" || !command.animation) {
      staged.cancel();
      return command.action === "select" ? command : { action: "save", pngDataUrl: command.pngDataUrl, animation: null };
    }

    const { byteLength, transferId, ...descriptor } = command.animation;
    return {
      action: "save",
      pngDataUrl: command.pngDataUrl,
      animation: { ...descriptor, data: staged.resolve({ byteLength, transferId }, "icon") }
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

  return { upload: staged.upload, resolve, describe, read, cancel: staged.cancel, invalidate: staged.invalidate };
}
