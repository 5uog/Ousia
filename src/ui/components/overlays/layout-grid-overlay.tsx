/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { RENDERER_OPERATION } from "../../../config/ipc/operations/renderer-operation";
import { useLayoutEffect, useRef } from "react";
import { attachLayoutGrid } from "../../client/presentation/layout-grid";
import { reportRendererOperation, reportClientFailure } from "../../client/state/transport";

export function LayoutGridOverlay({ applied, failed }: {
  applied: () => void;
  failed: () => void
}) {
  const overlay = useRef<HTMLCanvasElement>(null);
  const reported = useRef(false);
  const callbacks = useRef({ applied, failed });

  useLayoutEffect(() => {
    if (!overlay.current) return;

    const dispose = attachLayoutGrid(overlay.current);

    if (!reported.current) {
      reported.current = true;
      if (dispose) {
        callbacks.current.applied();
        reportRendererOperation(RENDERER_OPERATION.gridEnabled);
      } else {
        reportClientFailure();
        callbacks.current.failed();
      }
    }

    return dispose;
  }, []);

  return (<canvas ref={overlay} className="debug-grid-overlay" aria-hidden="true" />);
}
