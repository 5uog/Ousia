/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { Input } from "../../../../config/ipc/contract";
import type { SplashImageField } from "../../../../config/settings/splash/splash";
import type { Appearance } from "../../../../config/settings/appearance/appearance";
import { KEEP_THEME_BACKGROUND } from "../../../../config/settings/theme/theme-background";
import { GIF_MIME } from "../../../../config/settings/image/application-icon";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";
import type { Application } from "../../../startup/composition";
import type { Storage } from "../../../../storage/entry";
import { createBinaryUpload, readBinaryChunk } from "./binary-transfer";
import { validateBackground } from "./validation";

type ImageField = SplashImageField | "backgroundImage";

export function createAppearanceTransfers(application: Application, storage: Storage, nativeImage: typeof import("electron").nativeImage, revision: () => number) {
  const splashImageUpload = createBinaryUpload<SplashImageField>(revision);
  const backgroundUpload = createBinaryUpload<"themeBackground">(revision);
  const downloads = new Map<ImageField, {
    id: string;
    data: ArrayBuffer
  }>();
  const validateImage = (data: ArrayBuffer, dedicated = false) => validateBackground(nativeImage, data, dedicated);

  function read(field: ImageField) {
    downloads.delete(field);
    const id = application.snapshot().appearance[field];
    if (id === null) return null;

    const data = storage.appearance.read(id);
    downloads.set(field, { id, data });
    return { id, byteLength: data.byteLength };
  }

  function chunk(field: ImageField, id: string, offset: number) {
    const download = downloads.get(field);
    if (!download || download.id !== id || application.snapshot().appearance[field] !== id) throw new ApplicationFailure({ id: "error.settings.conflict" });

    const bytes = readBinaryChunk(download.data, offset);
    if (offset + bytes.byteLength === download.data.byteLength) downloads.delete(field);
    return bytes;
  }

  function saveSplash({ expectedRevision, data, field }: Input["splashImageSave"]) {
    const current = application.snapshot();
    if (expectedRevision !== current.appearanceRevision) {
      if (data) splashImageUpload.cancel(data.transferId);
      throw new ApplicationFailure({ id: "error.settings.conflict" });
    }

    let splashImage: string | null = null;
    let fixedFrame: number | undefined;
    if (data !== null) {
      const bytes = splashImageUpload.resolve(data, field);
      const dedicated = field === "splashImage";
      const source = validateImage(bytes, dedicated);

      splashImage = storage.appearance.commit(bytes, dedicated);
      if (dedicated && source.mime === GIF_MIME && splashImage !== current.appearance.splashImage) fixedFrame = source.frame + 1;
    } else splashImageUpload.cancel();

    const saved = application.setAppearance({
      expectedRevision,
      value: { ...current.appearance, [field]: splashImage, ...(field === "splashBackgroundImage" ? { splashBackgroundMode: splashImage === null ? "transparent" as const : "image" as const } : {}) }
    }, fixedFrame === undefined ? undefined : {
      id: "log.splash.gif.frame.saved",
      params: { frame: fixedFrame }
    });
    if (saved.appearanceRevision !== expectedRevision) application.playSound("success");

    return saved;
  }

  function saveBackground({ expectedRevision, data, backgroundMode, visuals }: Input["themeBackgroundSave"]) {
    const current = application.snapshot();
    if (expectedRevision !== current.appearanceRevision) {
      if (data !== null && data !== KEEP_THEME_BACKGROUND) backgroundUpload.cancel(data.transferId);
      throw new ApplicationFailure({ id: "error.settings.conflict" });
    }

    let backgroundImage = data === KEEP_THEME_BACKGROUND ? current.appearance.backgroundImage : null;
    if (data !== null && data !== KEEP_THEME_BACKGROUND) {
      const bytes = backgroundUpload.resolve(data, "themeBackground");
      validateImage(bytes);
      backgroundImage = storage.appearance.commit(bytes);
    } else backgroundUpload.cancel();

    const saved = application.setAppearance({
      expectedRevision,
      value: {
        ...current.appearance,
        backgroundImage,
        backgroundMode,
        visuals: { ...current.appearance.visuals, ...visuals }
      }
    });
    if (saved.appearanceRevision !== expectedRevision) application.playSound("success");

    return saved;
  }

  return {
    splashImageUpload,
    backgroundUpload,
    validateImage,
    saveSplash,
    saveBackground,
    readSplash: (field: SplashImageField) => read(field),
    splashChunk: ({ field, id, offset }: Input["splashImageChunk"]) => chunk(field, id, offset),
    readBackground: () => read("backgroundImage"),
    backgroundChunk: ({ id, offset }: Input["themeBackgroundChunk"]) => chunk("backgroundImage", id, offset),
    invalidate(appearance: Appearance) {
      splashImageUpload.invalidate();
      backgroundUpload.invalidate();
      for (const [field, download] of downloads) if (appearance[field] !== download.id) downloads.delete(field);
    },
    cancel() {
      splashImageUpload.cancel();
      backgroundUpload.cancel();
      downloads.clear();
    }
  };
}
