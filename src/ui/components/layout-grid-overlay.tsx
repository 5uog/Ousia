/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useLayoutEffect, useRef } from "react";
import { attachLayoutGrid } from "../client/layout-grid";

export function LayoutGridOverlay() {
  const overlay = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    if (overlay.current) return attachLayoutGrid(overlay.current);
  }, []);

  return (<canvas ref={overlay} className="debug-grid-overlay" aria-hidden="true" />);
}
