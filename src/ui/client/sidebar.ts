/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SIDEBAR_PROJECTION } from "../../config/ui/sidebar";
import { sameSidebarItems, visiblePages } from "../../config/settings/sidebar";
import type { SidebarObservation, SidebarValues } from "../../config/settings/sidebar";

export function projectSidebar(root: HTMLElement, values: SidebarValues): SidebarObservation {
  root.style.setProperty(SIDEBAR_PROJECTION.width, `${values.width}px`);
  const sidebar = root.querySelector<HTMLElement>(SIDEBAR_PROJECTION.selector);
  const shell = root.querySelector<HTMLElement>(SIDEBAR_PROJECTION.shell);
  if (!sidebar || !shell) return { width: false, placement: false, mode: false, autoCollapse: false, order: false, hidden: false, favorites: false };

  const narrow = getComputedStyle(root).getPropertyValue(SIDEBAR_PROJECTION.narrow).trim() === "true";
  const effective = values.autoCollapse && narrow ? "icons" : values.mode;
  root.dataset.sidebarCollapsed = String(effective === "icons");
  const bounds = sidebar.getBoundingClientRect();
  const columns = getComputedStyle(shell).gridTemplateColumns.split(/\s+/u).map(Number.parseFloat);
  const requested = Number.parseFloat(getComputedStyle(root).getPropertyValue(SIDEBAR_PROJECTION.width));
  const right = values.placement === "right";
  const placement = shell.dataset.sidebarPlacement === values.placement && (right ? Math.abs(bounds.right - shell.getBoundingClientRect().right) : Math.abs(bounds.left - shell.getBoundingClientRect().left)) <= SIDEBAR_PROJECTION.tolerance;
  const column = columns[right ? columns.length - 1 : 0];
  const widthMatches = column !== undefined && requested === values.width && bounds.width > 0 && Math.abs(bounds.width - column) <= SIDEBAR_PROJECTION.tolerance && bounds.width < shell.getBoundingClientRect().width;
  const width = !widthMatches ? false : effective === "icons" ? null : Math.round(bounds.width);

  const labels = Array.from(sidebar.querySelectorAll<HTMLElement>(".nav-name"));
  const rootStyle = getComputedStyle(root);
  const rendered = rootStyle.getPropertyValue(SIDEBAR_PROJECTION.effectiveMode).trim() === effective && labels.length > 0 && labels.every((label) => (getComputedStyle(label).display === "none") === (effective === "icons"));
  const mode = shell.dataset.sidebarMode !== values.mode || !rendered ? false : effective !== values.mode ? null : true;
  const autoCollapse = shell.dataset.sidebarAuto === String(values.autoCollapse) && rendered;

  const visible = Array.from(sidebar.querySelectorAll<HTMLElement>("[data-sidebar-page]"), (element) => element.dataset.sidebarPage ?? "");
  const order = sameSidebarItems(visible, visiblePages(values));
  const hidden = values.order.every((page) => visible.includes(page) !== values.hidden.includes(page));

  const pinned = Array.from(sidebar.querySelectorAll<HTMLElement>("[data-sidebar-favorite]"), (element) => element.dataset.sidebarFavorite ?? "");
  const favorites = sameSidebarItems(pinned, values.favorites);

  return { width, placement, mode, autoCollapse, order, hidden, favorites };
}
