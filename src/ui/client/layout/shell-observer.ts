/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SHELL_GEOMETRY_PROJECTION } from "../../../config/ui/layout/shell";
import { PRESENTATION_PROJECTION } from "../../../config/ui/layout/projection";
import { geometry } from "./measurement-coordinator";
import { projectPixelLength, projectStyleProperty } from "./dom-projection";

export function observeShell(root: HTMLElement): (() => void) | undefined {
  const header = root.querySelector<HTMLElement>(SHELL_GEOMETRY_PROJECTION.header);
  const status = root.querySelector<HTMLElement>(PRESENTATION_PROJECTION.statusBar);

  if (!header) return;

  const observation = geometry.register((measurements) => {
    const headerHeight = measurements.borderBox(header)?.blockSize ?? measurements.rect(header).height;
    const statusHeight = status ? measurements.borderBox(status)?.blockSize ?? measurements.rect(status).height : 0;

    return () => {
      projectPixelLength(root.style, SHELL_GEOMETRY_PROJECTION.headerHeight, headerHeight);
      projectPixelLength(root.style, SHELL_GEOMETRY_PROJECTION.statusHeight, statusHeight);
    };
  });

  observation.observe(header, "border-box");
  if (status) observation.observe(status, "border-box");
  observation.run();

  return () => {
    observation.disconnect();
    projectStyleProperty(root.style, SHELL_GEOMETRY_PROJECTION.headerHeight, null);
    projectStyleProperty(root.style, SHELL_GEOMETRY_PROJECTION.statusHeight, null);
  };
}
