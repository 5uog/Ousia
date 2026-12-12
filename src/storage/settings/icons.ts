/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_ICON } from "../../config/settings/image/application-icon";
import { PNG_DATA_URL_PREFIX } from "../../constants/png";
import type { IconAnimationSettings, IconSnapshot } from "../../config/settings/image/application-icon";
import { isAnimationSettings, isIconState, isPngDataUrl } from "../../config/settings/image/icon-validation";
import { inspectGif } from "../../config/settings/image/helpers/gif";
import { exactRecord } from "../../config/shared/validation";
import { ApplicationFailure } from "../../config/shared/messages/failure";
import { ICON_FILES, SETTING_KEYS } from "../../config/storage/paths";
import type { Settings } from "./values";
import type { Catalog } from "../files/catalog";

function invalid(): never {
  throw new ApplicationFailure({ id: "error.storage.settings" });
}

export function createIconSettings(settings: Settings, files: Catalog) {
  const key = SETTING_KEYS.applicationIcon;

  function readFile(references: ReadonlyMap<string, string>, role: string, kind: string): Buffer {
    const id = references.get(role);
    if (!id || files.get(id).kind !== kind) invalid();
    return files.read(id);
  }

  function readConfiguration() {
    const stored = settings.read(key);
    const references = settings.references(key);
    if (stored === undefined) {
      if (references.size) invalid();
      return { state: DEFAULT_ICON, animation: null, references };
    }

    if (!exactRecord(stored, ["state", "animation"]) || !isIconState(stored.state)) invalid();

    const state = stored.state;
    const animation = isAnimationSettings(stored.animation) ? stored.animation : stored.animation === null ? null : invalid();
    if (!state.customRevision) {
      if (references.size || animation) invalid();
    } else {
      const expectedRoles = animation ? [ICON_FILES.pngRole, ICON_FILES.gifRole] : [ICON_FILES.pngRole];
      if (references.size !== expectedRoles.length || !expectedRoles.every((role) => references.has(role))) invalid();
    }

    return { state, animation, references };
  }

  function readPng(references: ReadonlyMap<string, string>): string {
    const png = readFile(references, ICON_FILES.pngRole, ICON_FILES.pngKind);
    return `${PNG_DATA_URL_PREFIX}${png.toString("base64")}`;
  }

  function selectedPng(): string | null {
    const { state, references } = readConfiguration();
    return state.selection === "custom" ? readPng(references) : null;
  }

  function load(): IconSnapshot {
    const { state, animation, references } = readConfiguration();
    if (!state.customRevision) return { state, preview: null };

    const pngDataUrl = readPng(references);
    if (!animation) return {
      state,
      preview: { revision: state.customRevision, pngDataUrl, animation: null }
    };

    const bytes = readFile(references, ICON_FILES.gifRole, ICON_FILES.gifKind);
    const metadata = inspectGif(bytes);
    if (!metadata || animation.frame >= metadata.frameCount) invalid();

    const data = Uint8Array.from(bytes).buffer;

    return {
      state,
      preview: {
        revision: state.customRevision,
        pngDataUrl,
        animation: { ...animation, data, metadata }
      }
    };
  }

  function save({ state, preview }: IconSnapshot): void {
    if (!isIconState(state) || (preview ? preview.revision !== state.customRevision : state.customRevision !== DEFAULT_ICON.customRevision)) invalid();

    const references = new Map<string, string>();
    let animation: IconAnimationSettings | null = null;
    if (preview) {
      if (!isPngDataUrl(preview.pngDataUrl)) invalid();

      const png = Buffer.from(preview.pngDataUrl.slice(PNG_DATA_URL_PREFIX.length), "base64");
      references.set(ICON_FILES.pngRole, files.commit({ kind: ICON_FILES.pngKind, origin: ICON_FILES.origin, data: png }).id);

      if (preview.animation) {
        const { name, frame, crop, playSidebar, data } = preview.animation;
        animation = { name, frame, crop, playSidebar };
        if (!isAnimationSettings(animation)) invalid();

        references.set(ICON_FILES.gifRole, files.commit({ kind: ICON_FILES.gifKind, origin: ICON_FILES.origin, data: new Uint8Array(data) }).id);
      }
    }

    settings.writeWithFiles(key, { state, animation }, references);
  }

  return { load, save, selectedPng };
}
