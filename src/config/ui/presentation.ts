/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const PRESENTATION_PROJECTION = Object.freeze({ motionScale: "--ui-motion-scale", shell: ".app-shell", statusBar: ".workspace-status", scrollRegions: ".nav-list, .workspace:not(:has(> [data-panel=\"logs\"])), .log-view, .global-search-results, .settings-overflow-menu, .contextual-help-tooltip", pagePanel: ".workspace > .tab-panel:not([data-panel=\"settings\"]), .workspace > [data-panel=\"settings\"] > .settings-form", pageAnimations: { none: "none", fade: "workspace-fade", slide: "workspace-slide" } as const });
