/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PRESENTATION_PROJECTION } from "../layout/projection";

const SEARCH_SELECTOR = ".global-search";
const EXPANDED_ATTRIBUTE = "aria-expanded";

export const SIDEBAR_PROJECTION = Object.freeze({
  selector: ".sidebar",
  shell: PRESENTATION_PROJECTION.shell,
  search: SEARCH_SELECTOR,
  logo: ".nav-logo",
  label: ".nav-name",

  page: "[data-sidebar-page]",
  favorite: "[data-sidebar-favorite]",
  engaged: `:has(:focus-visible), :has(${SEARCH_SELECTOR}:focus-within), :has([${EXPANDED_ATTRIBUTE}="true"])`,
  expandedAttribute: EXPANDED_ATTRIBUTE,
  collapsedAttribute: "data-sidebar-collapsed",

  width: "--sidebar-width",
  effectiveWidth: "--sidebar-effective-width",
  effectiveMode: "--sidebar-effective-mode",
  visibilityTargets: ".nav-name, .nav-subtitle, .settings-overflow, .nav-log-badge, .nav-log-dot, .global-search, .global-search-results",
  visibilityTransitions: ["visibility", "opacity"] as readonly string[],
  tolerance: 1
});

export function sidebarTarget(field: string): string {
  return `sidebar-${field}`;
}

export const SIDEBAR_STRUCTURE_SELECTORS = { visible: SIDEBAR_PROJECTION.page, pinned: SIDEBAR_PROJECTION.favorite, labels: SIDEBAR_PROJECTION.label, search: SIDEBAR_PROJECTION.search, motionTargets: SIDEBAR_PROJECTION.visibilityTargets } as const;
