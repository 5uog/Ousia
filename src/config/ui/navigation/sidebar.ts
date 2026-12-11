/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PRESENTATION_PROJECTION } from "../layout/projection";

const EXPANDED_ATTRIBUTE = "aria-expanded";

export const SIDEBAR_PROJECTION = Object.freeze({
  selector: ".sidebar",
  shell: PRESENTATION_PROJECTION.shell,
  logo: ".nav-logo",
  label: ".nav-name",

  page: "[data-sidebar-page]",
  favorite: "[data-sidebar-favorite]",
  engaged: `:has(:focus-visible), :has([${EXPANDED_ATTRIBUTE}="true"])`,
  expandedAttribute: EXPANDED_ATTRIBUTE,
  collapsedAttribute: "data-sidebar-collapsed",

  width: "--sidebar-width",
  effectiveWidth: "--sidebar-effective-width",
  effectiveMode: "--sidebar-effective-mode",
  visibilityTargets: ".nav-name, .nav-subtitle, .settings-overflow, .nav-log-badge, .nav-log-dot",
  visibilityTransitions: ["visibility", "opacity"] as readonly string[],
  tolerance: 1
});

export function sidebarTarget(field: string): string {
  return `sidebar-${field}`;
}

export const SIDEBAR_STRUCTURE_SELECTORS = { visible: SIDEBAR_PROJECTION.page, pinned: SIDEBAR_PROJECTION.favorite, labels: SIDEBAR_PROJECTION.label, motionTargets: SIDEBAR_PROJECTION.visibilityTargets } as const;
