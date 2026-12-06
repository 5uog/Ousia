/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const SIDEBAR_PROJECTION = Object.freeze({ width: "--sidebar-width", selector: ".sidebar", search: ".global-search", logo: ".nav-logo", effectiveWidth: "--sidebar-effective-width", effectiveMode: "--sidebar-effective-mode", shell: ".app-shell", tolerance: 1 });

export function sidebarTarget(field: string): string {
  return `sidebar-${field}`;
}
