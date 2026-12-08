/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fontDiscoveryError, isFontFamily, DEFAULT_FONT } from "../../../config/settings/interface/interface";
import { desktop, reportClientFailure } from "../state/transport";

type LocalFontWindow = Window & {
  queryLocalFonts?: () => Promise<readonly {
    family: string
  }[]>
};

export function useLocalFonts(required: boolean) {
  const [families, setFamilies] = useState<readonly string[] | null>(null);
  const [loading, setLoading] = useState(false);
  const generation = useRef(0);
  const attempted = useRef(false);
  const refresh = useCallback(async () => {
    const request = ++generation.current;
    attempted.current = true;
    setLoading(true);

    try {
      const query = (window as LocalFontWindow).queryLocalFonts;
      if (!query) {
        setFamilies([]);
        void desktop.reportFontDiscoveryFailure("NotSupportedError").catch(reportClientFailure);
        return;
      }

      const fonts = await query.call(window);
      if (generation.current !== request) return;

      setFamilies([...new Set(fonts.map(({ family }) => family).filter((family) => isFontFamily(family) && family !== DEFAULT_FONT))].sort((left, right) => left.localeCompare(right)));
    } catch (error) {
      if (generation.current !== request) return;

      setFamilies([]);
      const name = fontDiscoveryError(error instanceof Error ? error.name : undefined);
      void desktop.reportFontDiscoveryFailure(name).catch(reportClientFailure);
    } finally {
      if (generation.current === request) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!required) return;

    function discover() {
      if (!attempted.current && document.visibilityState === "visible") void refresh();
    }

    document.addEventListener("visibilitychange", discover);
    discover();
    return () => document.removeEventListener("visibilitychange", discover);
  }, [required, refresh]);

  return useMemo(() => ({ families, loading, refresh }), [families, loading, refresh]);
}
