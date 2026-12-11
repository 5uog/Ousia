/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SHELL_GEOMETRY_PROJECTION } from "../../../config/ui/layout/shell";
import { geometry } from "./measurement-coordinator";
import { projectPixelLength, projectStyleProperty } from "./dom-projection";

export function observeShell(root: HTMLElement): (() => void) | undefined {
  const footer = root.querySelector<HTMLElement>(SHELL_GEOMETRY_PROJECTION.footer);

  if (!footer) return;

  const observation = geometry.register((measurements) => {
    const footerHeight = measurements.borderBox(footer)?.blockSize ?? measurements.rect(footer).height;

    return () => {
      projectPixelLength(root.style, SHELL_GEOMETRY_PROJECTION.footerHeight, footerHeight);
    };
  });

  observation.observe(footer, "border-box");
  observation.run();

  return () => {
    observation.disconnect();
    projectStyleProperty(root.style, SHELL_GEOMETRY_PROJECTION.footerHeight, null);
  };
}
