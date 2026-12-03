/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useState } from "react";
import { PNG_DATA_URL_PREFIX } from "../../config/settings/application-icons";
import { desktop, reportClientFailure } from "./transport";

export function useApplicationIconPreview(revision: number): string | null {
  const [preview, setPreview] = useState<{
    revision: number;
    url: string
  } | null>(null);
  useEffect(() => {
    if (revision === 0) return;
    let active = true;
    let url: string | null = null;
    void desktop.iconPreview().then((result) => {
      if (!active) return;
      if (!result.ok || !result.value?.startsWith(PNG_DATA_URL_PREFIX)) {
        reportClientFailure();
        return;
      }
      const data = atob(result.value.slice(PNG_DATA_URL_PREFIX.length));
      const bytes = new Uint8Array(data.length);
      for (let index = 0; index < data.length; index++) bytes[index] = data.charCodeAt(index);
      url = URL.createObjectURL(new Blob([bytes], { type: "image/png" }));
      setPreview({ revision, url });
    }).catch(() => {
      if (active) reportClientFailure();
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [revision]);
  return preview?.revision === revision ? preview.url : null;
}
