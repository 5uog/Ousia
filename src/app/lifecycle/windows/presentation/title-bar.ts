/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DESKTOP_PLATFORMS } from "../../../../config/app/desktop/platform";
import { TITLE_BAR_COLORS, TITLE_BAR_OPTIONS } from "../../../../config/app/desktop/window";
import type { Snapshot } from "../../../../config/ipc/schemas/contract";
import { activeThemeColors } from "../../../../config/settings/theme/theme";
import { themeContrast } from "../../../../config/settings/theme/theme-colors";
import type { TitleBarStyle } from "../../../../config/settings/desktop/window-behavior";

type TitleBarAppearance = Pick<Snapshot, "appearance" | "resolvedTheme" | "projectionRevision">;
type TitleBarPalette = {
  color: string;
  symbolColor: string
};

function windowControlPalette({ appearance, resolvedTheme }: TitleBarAppearance): TitleBarPalette {
  const { background, lightSymbol, darkSymbol } = TITLE_BAR_COLORS;
  const customBackground = activeThemeColors(appearance, resolvedTheme).background;
  const light = customBackground === undefined ? resolvedTheme === "dark" : themeContrast(lightSymbol, customBackground) >= themeContrast(darkSymbol, customBackground);

  return { color: background, symbolColor: light ? lightSymbol : darkSymbol };
}

export function createWindowTitleBar(style: TitleBarStyle, platform: NodeJS.Platform, initial: TitleBarAppearance) {
  const initialPalette = platform === DESKTOP_PLATFORMS.windows && style === "custom" ? windowControlPalette(initial) : null;
  let submitted = initialPalette;
  let latestRevision = initial.projectionRevision;
  let failedRevision: number | null = null;

  return {
    options: initialPalette ? { ...TITLE_BAR_OPTIONS.custom, titleBarOverlay: initialPalette } : TITLE_BAR_OPTIONS[style],
    synchronize(next: TitleBarAppearance, apply: (palette: TitleBarPalette) => void) {
      if (!initialPalette || next.projectionRevision < latestRevision) return;

      latestRevision = next.projectionRevision;
      const palette = windowControlPalette(next);
      if (submitted?.symbolColor === palette.symbolColor || failedRevision === next.projectionRevision) return;

      try {
        apply(palette);
        submitted = palette;
        failedRevision = null;
      } catch (error) {
        submitted = null;
        failedRevision = next.projectionRevision;
        throw error;
      }
    }
  };
}
