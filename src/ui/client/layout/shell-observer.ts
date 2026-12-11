/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SHELL_GEOMETRY_PROJECTION } from "../../../config/ui/layout/shell";
import { geometry } from "./measurement-coordinator";
import { projectPixelLength, projectStyleProperty } from "./dom-projection";

export function observeShell(root: HTMLElement): (() => void) | undefined {
  const header = root.querySelector<HTMLElement>(SHELL_GEOMETRY_PROJECTION.header);
  const footer = root.querySelector<HTMLElement>(SHELL_GEOMETRY_PROJECTION.footer);

  if (!header) return;

  const observation = geometry.register((measurements) => {
    const headerHeight = measurements.borderBox(header)?.blockSize ?? measurements.rect(header).height;
    const footerHeight = footer ? measurements.borderBox(footer)?.blockSize ?? measurements.rect(footer).height : 0;

    return () => {
      projectPixelLength(root.style, SHELL_GEOMETRY_PROJECTION.headerHeight, headerHeight);
      projectPixelLength(root.style, SHELL_GEOMETRY_PROJECTION.footerHeight, footerHeight);
    };
  });

  observation.observe(header, "border-box");
  if (footer) observation.observe(footer, "border-box");
  observation.run();

  return () => {
    observation.disconnect();
    projectStyleProperty(root.style, SHELL_GEOMETRY_PROJECTION.headerHeight, null);
    projectStyleProperty(root.style, SHELL_GEOMETRY_PROJECTION.footerHeight, null);
  };
}
