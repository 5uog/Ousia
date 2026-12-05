/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useState } from "react";
import { PNG_MIME } from "../../config/settings/application-icon";
import { THEME_BACKGROUND_PROPERTY } from "../../config/settings/theme-background";
import type { ThemeBackground } from "../../config/settings/theme-background";
import { desktop, reportClientFailure } from "./transport";

export type BackgroundProjection = Readonly<{
  id: string;
  url: string
}>;

export function useThemeBackground(id: ThemeBackground): BackgroundProjection | null {
  const [asset, setAsset] = useState<BackgroundProjection | null>(null);
  useEffect(() => {
    setAsset(null);
    if (id === null) return;
    let active = true;
    let url: string | undefined;

    void desktop.readThemeBackground().then(async (result) => {
      if (!active || !result.ok || result.value?.id !== id) return;
      url = URL.createObjectURL(new Blob([result.value.data], { type: PNG_MIME }));
      const image = new Image();
      image.src = url;
      await image.decode();
      if (active) setAsset({ id, url });
    }).catch(() => {
      if (active) reportClientFailure();
    });

    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);

  return asset?.id === id ? asset : null;
}

export function projectBackground(root: HTMLElement, asset: BackgroundProjection | null): ThemeBackground {
  if (asset === null) root.style.removeProperty(THEME_BACKGROUND_PROPERTY);
  else root.style.setProperty(THEME_BACKGROUND_PROPERTY, `url("${asset.url}")`);

  const projected = getComputedStyle(root.ownerDocument.body, "::before").backgroundImage;
  return asset && projected.includes(asset.url) ? asset.id : null;
}
