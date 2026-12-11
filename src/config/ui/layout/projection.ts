/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const PRESENTATION_PROJECTION = Object.freeze({ reducedMotionQuery: "(prefers-reduced-motion: reduce)", motionScale: "--ui-motion-scale", shell: ".app-shell", animatedLogo: ".nav-logo-animation", statusBar: ".workspace-status", scrollRegionDependencies: ".nav-list, .workspace, .workspace-scrollbars, .log-view, .global-search-results, .settings-overflow-menu, [data-panel]", pagePanelDependencies: ".workspace, .tab-panel, .settings-form, [data-panel]", scrollRegions: ".nav-list, .workspace-scrollbars, .workspace:not(:has(> [data-panel=\"logs\"])), .log-view, .global-search-results, .settings-overflow-menu", pagePanel: ".workspace > .tab-panel:not([data-panel=\"settings\"]), .workspace > [data-panel=\"settings\"] > .settings-form", pageAnimations: { none: "none", fade: "workspace-fade", slide: "workspace-slide" } as const });

export const STRUCTURE_DEPENDENCIES = { shell: PRESENTATION_PROJECTION.shell, regions: PRESENTATION_PROJECTION.scrollRegionDependencies, panel: PRESENTATION_PROJECTION.pagePanelDependencies, status: PRESENTATION_PROJECTION.statusBar, logo: PRESENTATION_PROJECTION.animatedLogo } as const;
export const PRESENTATION_ATTRIBUTES = ["class", "style", "hidden", "data-panel", "data-active-tab", "data-context-help", "data-tooltips", "data-tooltip-delay", "data-scrollbars", "data-page-transition", "data-motion-enabled", "data-ui-animations", "data-animation-speed", "data-pause-inactive", "data-sync-reduced-motion"] as const;

export const CSS_EFFECT_EVENTS = ["transitionrun", "transitionend", "transitioncancel", "animationstart", "animationend", "animationcancel"] as const;
