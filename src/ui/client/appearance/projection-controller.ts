/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useAppearanceImage } from "../images/appearance-image";

import { settingsCategoryTarget } from "../../../config/ui/navigation/navigation";
import { projectAttribute } from "../layout/dom-projection";
import { EMPTY_THEME_COLORS } from "../../../config/settings/theme/theme-colors";
import type { ThemeColors } from "../../../config/settings/theme/theme-colors";
import { useLocalFonts } from "./font-discovery";
import type { InterfaceObservation } from "../../../config/settings/interface/interface";
import { DEFAULT_FONT, numericFontFamily, sameInterfaceObservation } from "../../../config/settings/interface/interface";
import type { SidebarObservation } from "../../../config/settings/interface/sidebar";
import type { GeometryMeasurements } from "../layout/measurement-coordinator";
import { observeSidebar } from "../navigation/sidebar/projection-observer";
import { projectPresentation, observePresentation } from "../interface/projection-observer";
import { observeInterface, projectInterface, projectInterfaceAttributes } from "./typography-projection";
import { observeTheme, observeThemeVisuals, projectTheme, projectThemeVisuals, readHighContrast, readThemeDefaults } from "./theme-projection";
import type { CustomTheme } from "../../../config/settings/theme/custom-theme";
import { activeThemeColors, effectiveThemeBackground, effectiveThemeVisuals, resolveTheme, sameAppearanceProjection } from "../../../config/settings/theme/theme";
import type { AppearanceProjection } from "../../../config/settings/theme/theme";
import { useLayoutEffect, useRef, useState } from "react";
import { observeBackground, projectBackground } from "../images/theme-background";
import { DEFAULT_APPEARANCE } from "../../../config/settings/appearance/defaults";
import type { Appearance, Theme } from "../../../config/settings/appearance/appearance";
import type { Snapshot } from "../../../config/ipc/schemas/contract";
import { desktop, reportClientFailure } from "../state/transport";

type ProjectionObservation = (sidebar?: SidebarObservation | null, measurements?: GeometryMeasurements, presentation?: ReturnType<typeof observePresentation>) => void;

export function useAppearanceProjection(snapshot: Snapshot | null, appearance: Appearance, page: Snapshot["page"], active: boolean, reducedMotion: boolean) {
  const ready = snapshot !== null && !snapshot.licenceRequired;
  const appearanceRevision = ready ? snapshot.appearanceRevision : undefined;
  const lastInterfaceReport = useRef<InterfaceObservation | null>(null);
  const projectionObservation = useRef<ProjectionObservation | null>(null);
  const refreshObservation = useRef<(() => void) | null>(null);
  const lastAppearanceReport = useRef<AppearanceProjection | null>(null);
  const [themePreview, setThemePreview] = useState<CustomTheme | null>(null);
  const [themeDefaults, setThemeDefaults] = useState<Readonly<Record<Theme, ThemeColors>>>({ dark: EMPTY_THEME_COLORS, light: EMPTY_THEME_COLORS });

  const backgroundId = effectiveThemeBackground(appearance);
  const loadedBackground = useAppearanceImage(ready ? appearance.backgroundImage : null);
  const background = appearance.highContrast ? null : loadedBackground;
  const projectionRevision = ready ? snapshot.projectionRevision : undefined;
  const { uiScale, fontFamily, fontSize, numericFont, density } = appearance.typography;
  const customFonts = appearance.typography.fontFamily !== DEFAULT_FONT || numericFontFamily(appearance.typography.numericFont) !== null;
  const [interfaceVisible, setInterfaceVisible] = useState(false);
  const localFonts = useLocalFonts(ready && (customFonts || page === "settings" && (interfaceVisible || snapshot?.settingsCategory === "interface")));
  const resolvedTheme = snapshot?.resolvedTheme ?? resolveTheme(DEFAULT_APPEARANCE, false);
  const activeThemePreview = !appearance.highContrast && page === "settings" ? themePreview : null;

  useLayoutEffect(() => {
    if (page !== "settings" || !ready) {
      setInterfaceVisible(false);
      return;
    }

    const section = document.getElementById(settingsCategoryTarget("interface"))?.parentElement;
    if (!section) return;

    const observer = new IntersectionObserver((entries) => setInterfaceVisible(entries.some((entry) => entry.isIntersecting)));
    observer.observe(section);
    return () => observer.disconnect();
  }, [page, ready]);

  useLayoutEffect(() => {
    setThemeDefaults(readThemeDefaults(document.documentElement));
  }, []);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const typography = { uiScale, fontFamily, fontSize, numericFont, density };
    let projectedTypography: ReturnType<typeof projectInterface> | null = null;

    if (appearanceRevision !== undefined) {
      try {
        projectedTypography = projectInterface(root, typography, localFonts.families);
      } catch (error) {
        reportClientFailure(error);
      }
    }

    projectTheme(root, activeThemePreview?.colors ?? activeThemeColors(appearance, resolvedTheme));
    projectThemeVisuals(root, effectiveThemeVisuals(appearance));

    projectAttribute(root, "lang", appearance.language);
    projectAttribute(root, "data-theme", activeThemePreview?.base ?? resolvedTheme);
    projectAttribute(root, "data-high-contrast", String(appearance.highContrast));

    projectAttribute(document.body, "data-active-tab", page);

    if (appearanceRevision !== undefined) {
      projectInterfaceAttributes(root, typography);
      projectPresentation(root, appearance.presentation, active, reducedMotion);
    }

    projectBackground(root, background, appearance.backgroundMode);

    let appearanceObserved = false;
    let activeObservation = true;
    let pendingInterface: typeof lastInterfaceReport.current = null;

    function observe(sidebar?: SidebarObservation | null, measurements?: GeometryMeasurements, presentation?: ReturnType<typeof observePresentation>) {
      try {
        if (!appearanceObserved && projectionRevision !== undefined && !activeThemePreview && (backgroundId === null || background !== null)) {
          const style = measurements?.style(root) ?? getComputedStyle(root);
          const observation = observeTheme(style);
          const visuals = observeThemeVisuals(style);
          const backgroundProjection = observeBackground(root, background);

          const projected: AppearanceProjection = { revision: projectionRevision, language: root.lang as Appearance["language"], theme: observation.theme, colors: observation.colors, visuals, highContrast: readHighContrast(style), ...backgroundProjection };

          appearanceObserved = true;
          if (!lastAppearanceReport.current || !sameAppearanceProjection(lastAppearanceReport.current, projected)) {
            void desktop.confirmAppearance(projected).then((result) => {
              if (!activeObservation) return;

              if (result.ok) lastAppearanceReport.current = projected;
              else appearanceObserved = false;
            }).catch((error) => {
              if (!activeObservation) return;

              appearanceObserved = false;
              reportClientFailure(error);
            });
          }
        }

        if (appearanceRevision === undefined || projectedTypography === null || !sidebar || !presentation || !measurements || (customFonts && localFonts.families === null)) return;

        const report = { revision: appearanceRevision, values: observeInterface(measurements.style(root), projectedTypography), sidebar, presentation: presentation.read(measurements) };
        if (lastInterfaceReport.current && sameInterfaceObservation(lastInterfaceReport.current, report)) return;

        if (pendingInterface && sameInterfaceObservation(pendingInterface, report)) return;
        pendingInterface = report;
        void desktop.confirmInterface(report).then((result) => {
          if (!activeObservation || pendingInterface !== report) return;
          pendingInterface = null;
          if (result.ok) lastInterfaceReport.current = report;
        }).catch((error) => {
          if (!activeObservation || pendingInterface !== report) return;

          pendingInterface = null;
          reportClientFailure(error);
        });
      } catch (error) {
        reportClientFailure(error);
      }
    }

    projectionObservation.current = observe;
    if (appearanceRevision === undefined) observe();
    else refreshObservation.current?.();
    return () => {
      activeObservation = false;
      projectionObservation.current = null;
    };
  }, [appearanceRevision, projectionRevision, appearance, resolvedTheme, activeThemePreview, backgroundId, background, uiScale, fontFamily, fontSize, numericFont, density, customFonts, localFonts.families, active, reducedMotion, page]);

  useLayoutEffect(() => {
    if (!ready) return;

    const root = document.documentElement;
    const presentation = observePresentation(root, appearance.presentation, active, reducedMotion, (): void => observation.schedule());
    const observation = observeSidebar(root, appearance.sidebar, (sidebar, measurements) => projectionObservation.current?.(sidebar, measurements, presentation));

    refreshObservation.current = () => {
      presentation.refresh();
      observation.refresh();
    };
    return () => {
      refreshObservation.current = null;
      observation.disconnect();
      presentation.disconnect();
    };
  }, [ready, appearance.sidebar, appearance.presentation, active, reducedMotion]);

  return { localFonts, themeDefaults, setThemePreview, loadedBackground };
}
