/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const SHELL_GEOMETRY_PROJECTION = Object.freeze({ header: ".topbar", headerHeight: "--topbar-rendered-height", footer: ".workspace-footer", footerHeight: "--workspace-footer-height" });

export const WORKSPACE_SCROLL_PROJECTION = Object.freeze({ source: ".workspace:not(:has(> .log-view)), .workspace > .log-view", scrollbars: ".workspace-scrollbars", scrollbarSize: "--scrollbar-size", inlineRange: "--workspace-scroll-range-inline", blockRange: "--workspace-scroll-range-block", inlineSize: "--workspace-scrollbar-inline-size", blockSize: "--workspace-scrollbar-block-size" });
