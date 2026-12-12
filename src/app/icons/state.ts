/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { NativeImage } from "electron";
import { DEFAULT_ICON, MAX_CUSTOM_ICON_BYTES } from "../../config/settings/image/application-icon";
import { PNG_DATA_URL_PREFIX } from "../../constants/png";
import type { ApplicationIconState, IconAnimation, IconAnimationInput, IconCommand, IconPreview, IconSnapshot } from "../../config/settings/image/application-icon";
import { inspectGif } from "../../config/settings/image/helpers/gif";
import { constrainCrop } from "../../config/settings/image/icon-crop";
import { ApplicationFailure } from "../../config/shared/messages/failure";
import { decodePng, invalidIcon } from "./native-image";

function validateAnimation(input: IconAnimationInput): IconAnimation {
  const metadata = inspectGif(new Uint8Array(input.data));
  if (!metadata || input.frame >= metadata.frameCount) invalidIcon();

  const crop = constrainCrop(metadata, input.crop);
  return Object.freeze({ ...input, metadata: Object.freeze(metadata), crop: Object.freeze(crop), playSidebar: input.playSidebar && metadata.frameCount > 1 });
}

export function createApplicationIcons(initial?: IconSnapshot, persist?: (value: IconSnapshot) => void) {
  let state: ApplicationIconState = initial?.state ?? DEFAULT_ICON;
  let preview: IconPreview | null = initial?.preview ?? null;
  let custom: NativeImage | null = preview ? decodePng(preview.pngDataUrl) : null;

  if (preview?.animation) preview = Object.freeze({ ...preview, animation: validateAnimation(preview.animation) });

  return {
    snapshot: () => state,
    image: () => state.selection === "custom" ? custom : null,
    preview: () => preview,
    change(command: IconCommand): boolean {
      if (command.action === "select") {
        if (command.selection === "custom" && !custom) throw new ApplicationFailure({ id: "error.app.icon.unavailable" });
        if (state.selection === command.selection) return false;

        const next = Object.freeze({ ...state, selection: command.selection });

        persist?.({ state: next, preview });
        state = next;
        return true;
      }

      const next = decodePng(command.pngDataUrl);
      const png = next.toPNG();
      if (!png.length || png.length > MAX_CUSTOM_ICON_BYTES) invalidIcon();

      const pngDataUrl = `${PNG_DATA_URL_PREFIX}${png.toString("base64")}`;
      const animation = command.animation ? validateAnimation(command.animation) : null;
      if (!animation && preview?.animation === null && preview.pngDataUrl === pngDataUrl && state.selection === "custom") return false;

      const revision = state.customRevision + 1;
      const nextPreview = Object.freeze({ revision, pngDataUrl, animation });
      const nextState: ApplicationIconState = Object.freeze({ selection: "custom", customRevision: revision });

      persist?.({ state: nextState, preview: nextPreview });
      custom = next;
      preview = nextPreview;
      state = nextState;
      return true;
    }
  };
}
