/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { DatabaseSync } from "node:sqlite";
import { APPEARANCE_STORAGE } from "../../config/settings/appearance-definition";
import type { Appearance } from "../../config/settings/appearance";
import { decodeBackgroundAsset } from "../../config/settings/theme-background";
import type { BackgroundGifSelection } from "../../config/settings/theme-background";
import { GIF_MIME } from "../../config/settings/application-icon";
import { THEME_BACKGROUND_FILES, SPLASH_IMAGE_ROLE, SPLASH_BACKGROUND_ROLE } from "../../config/storage/paths";
import { ApplicationFailure } from "../../config/shared/messages/failure";
import { transaction } from "../database/transaction";
import type { Catalog } from "../files/catalog";
import type { Settings } from "./values";

export function createAppearanceSettings(database: DatabaseSync, settings: Settings, files: Catalog) {
  const { key } = APPEARANCE_STORAGE;
  const { activeRole, kind, gifKind, origin } = THEME_BACKGROUND_FILES;

  function references(value: Appearance): Map<string, string> {
    const result = new Map<string, string>();
    if (value.splashBackgroundImage !== null) result.set(SPLASH_BACKGROUND_ROLE, value.splashBackgroundImage);
    if (value.splashImage !== null) result.set(SPLASH_IMAGE_ROLE, value.splashImage);
    if (value.backgroundImage !== null) result.set(activeRole, value.backgroundImage);
    for (const preset of value.themePresets.entries) if (preset.definition.backgroundImage !== null) result.set(preset.id, preset.definition.backgroundImage);
    return result;
  }

  function isBackgroundKind(value: string): boolean {
    return value === kind || value === gifKind;
  }

  function requireBackground(id: string): void {
    if (!isBackgroundKind(files.get(id).kind)) throw new ApplicationFailure({ id: "error.theme.background.invalid" });
  }

  function scheduleUnused(retained: ReadonlySet<string>) {
    for (const file of files.list()) if (isBackgroundKind(file.kind) && !retained.has(file.id)) files.scheduleDeletion(file);
  }

  return {
    save(value: Appearance): void {
      if (!APPEARANCE_STORAGE.validate(value)) throw new ApplicationFailure({ id: "error.invalid.request" });
      const next = references(value);
      for (const id of next.values()) requireBackground(id);

      settings.writeWithFiles(key, value, next, () => scheduleUnused(new Set(next.values())));
    },
    recover(): void {
      transaction(database, () => scheduleUnused(new Set(settings.references(key).values())));
      files.recoverDeletions();
    },
    commit(data: ArrayBuffer): string {
      const source = decodeBackgroundAsset(data);
      if (!source) throw new ApplicationFailure({ id: "error.theme.background.invalid" });

      return files.commit({ kind: source.mime === GIF_MIME ? gifKind : kind, origin, data: new Uint8Array(data) }).id;
    },
    gifSelection(id: string): BackgroundGifSelection | null {
      requireBackground(id);
      if (files.get(id).kind !== gifKind) return null;

      const source = decodeBackgroundAsset(Uint8Array.from(files.read(id)).buffer);
      if (source?.mime !== GIF_MIME) throw new ApplicationFailure({ id: "error.theme.background.invalid" });

      return { frame: source.frame, animated: source.animated };
    },
    read(id: string): ArrayBuffer {
      if (![...settings.references(key).values()].includes(id)) throw new ApplicationFailure({ id: "error.theme.background.invalid" });
      requireBackground(id);
      return Uint8Array.from(files.read(id)).buffer;
    }
  };
}
