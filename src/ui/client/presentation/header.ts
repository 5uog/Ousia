/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { HEADER_PROJECTION } from "../../../config/ui/presentation/header";
import { geometry } from "./geometry";
import { projectPixelLength, projectStyleProperty } from "./style-projection";

export function observeHeader(root: HTMLElement): (() => void) | undefined {
  const header = root.querySelector<HTMLElement>(HEADER_PROJECTION.selector);
  if (!header) return;

  const observation = geometry.register((measurements) => {
    const height = measurements.borderBox(header)?.blockSize ?? measurements.rect(header).height;
    return () => projectPixelLength(root.style, HEADER_PROJECTION.height, height);
  });
  observation.observe(header, "border-box");
  observation.run();

  return () => {
    observation.disconnect();
    projectStyleProperty(root.style, HEADER_PROJECTION.height, null);
  };
}
