/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SIDEBAR_PROJECTION } from "../../config/ui/sidebar";
import type { SidebarObservation, SidebarValues } from "../../config/settings/sidebar";

export function projectSidebar(root: HTMLElement, values: SidebarValues): SidebarObservation {
  root.style.setProperty(SIDEBAR_PROJECTION.width, `${values.width}px`);
  const sidebar = root.querySelector<HTMLElement>(SIDEBAR_PROJECTION.selector);
  const shell = root.querySelector<HTMLElement>(SIDEBAR_PROJECTION.shell);
  if (!sidebar || !shell) return { width: false };

  const bounds = sidebar.getBoundingClientRect();
  const columns = getComputedStyle(shell).gridTemplateColumns.split(/\s+/u).map(Number.parseFloat);
  const requested = Number.parseFloat(getComputedStyle(root).getPropertyValue(SIDEBAR_PROJECTION.width));
  const column = columns[0];
  const widthMatches = column !== undefined && requested === values.width && bounds.width > 0 && Math.abs(bounds.width - column) <= SIDEBAR_PROJECTION.tolerance && bounds.width < shell.getBoundingClientRect().width;
  const width = widthMatches ? Math.round(bounds.width) : false;

  return { width };
}
