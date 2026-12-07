/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { HEADER_PROJECTION } from "../../../config/ui/presentation/header";
import { projectPixelLength, projectStyleProperty } from "./style-projection";

export function observeHeader(root: HTMLElement): (() => void) | undefined {
  const header = root.querySelector<HTMLElement>(HEADER_PROJECTION.selector);
  if (!header) return;

  const observer = new ResizeObserver(([entry]) => {
    if (entry) projectPixelLength(root.style, HEADER_PROJECTION.height, entry.borderBoxSize[0]?.blockSize ?? entry.target.getBoundingClientRect().height);
  });
  observer.observe(header, { box: "border-box" });
  projectPixelLength(root.style, HEADER_PROJECTION.height, header.getBoundingClientRect().height);

  return () => {
    observer.disconnect();
    projectStyleProperty(root.style, HEADER_PROJECTION.height, null);
  };
}
