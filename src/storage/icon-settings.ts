/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_ICON, GIF_LIMITS, ICON_CHOICES, PNG_DATA_URL_PREFIX } from "../config/settings/application-icons";
import type { ApplicationIconState, IconAnimationInput, IconSnapshot } from "../config/settings/application-icons";
import { isCrop } from "../config/settings/icon-crop";
import { inspectGif } from "../config/settings/gif";
import { exactRecord } from "../config/shared/validation";
import { ApplicationFailure } from "../config/shared/messages/failure";
import { ICON_FILES, SETTING_KEYS } from "../config/storage/paths";
import type { Settings } from "./settings";
import type { Catalog } from "./catalog";

function invalid(): never {
  throw new ApplicationFailure({ id: "error.storage.settings" });
}

function isState(value: unknown): value is ApplicationIconState {
  return exactRecord(value, ["selection", "customRevision"]) && ICON_CHOICES.some((choice) => choice === value.selection) && typeof value.customRevision === "number" && Number.isSafeInteger(value.customRevision) && value.customRevision >= 0 && (value.customRevision !== 0 || value.selection === "default");
}

type AnimationSettings = Omit<IconAnimationInput, "data">;
function isAnimation(value: unknown): value is AnimationSettings {
  return exactRecord(value, ["name", "frame", "crop", "playSidebar"]) && typeof value.name === "string" && value.name.length > 0 && value.name.length <= GIF_LIMITS.maxNameLength && typeof value.frame === "number" && Number.isSafeInteger(value.frame) && value.frame >= 0 && isCrop(value.crop) && typeof value.playSidebar === "boolean";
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
    if (!exactRecord(stored, ["state", "animation"]) || !isState(stored.state) || (stored.animation !== null && !isAnimation(stored.animation))) invalid();
    const { state, animation } = stored;
    if (!state.customRevision) {
      if (references.size || animation) invalid();
    } else if (references.size !== (animation ? 2 : 1)) invalid();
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
    if (!isState(state) || (preview ? preview.revision !== state.customRevision : state.customRevision !== 0)) invalid();
    const references = new Map<string, string>();
    let animation: AnimationSettings | null = null;
    if (preview) {
      if (!preview.pngDataUrl.startsWith(PNG_DATA_URL_PREFIX)) invalid();
      const png = Buffer.from(preview.pngDataUrl.slice(PNG_DATA_URL_PREFIX.length), "base64");
      references.set(ICON_FILES.pngRole, files.commit({ kind: ICON_FILES.pngKind, origin: ICON_FILES.origin, data: png }).id);
      if (preview.animation) {
        const { name, frame, crop, playSidebar, data } = preview.animation;
        animation = { name, frame, crop, playSidebar };
        if (!isAnimation(animation)) invalid();
        references.set(ICON_FILES.gifRole, files.commit({ kind: ICON_FILES.gifKind, origin: ICON_FILES.origin, data: new Uint8Array(data) }).id);
      }
    }
    settings.writeWithFiles(key, { state, animation }, references);
  }

  return { load, save, selectedPng };
}
