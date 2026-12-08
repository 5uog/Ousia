/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

const PRIMARY_DISPLAY = null;

export const AUTOMATION = Object.freeze({
  version: 7,
  plan: "plan.json",
  preparation: "preparation.json",
  backgroundPreflightDirectory: "background-preflight",
  readyTimeoutMs: 20000,
  settleMs: 700,
  windowFraction: 0.72,
  bridge: "ousia",
  shell: ".app-shell",
  percentUnit: 100,
  zoomTolerance: 0.000001,
  themeNavigation: { page: "settings", category: "theme" },
  backgroundInput: ".theme-background-editor input[type=file]",
  backgroundSubmit: ".theme-background-fields button[type=submit]",
  backgroundRemove: ".theme-background-editor .settings-category-fields > button",
  gifPlayback: ".theme-background-editor button[role=switch]",
  backgroundFiles: { png: "background.png", gif: "background.gif", "gif-still": "background.gif" },
  fixtureMime: { png: "image/png", gif: "image/gif", "gif-still": "image/png" },
  backgroundLayouts: {
    cover: ["cover", "no-repeat"],
    contain: ["contain", "no-repeat"],
    center: ["auto", "no-repeat"],
    repeat: ["auto", "repeat"]
  },
  edgeNames: ["left", "right", "top", "bottom", "top-left", "top-right", "bottom-left", "bottom-right"],
  coreEdges: ["right", "bottom", "bottom-right"],
  backgroundVariants: ["none", "png", "gif"],
  alternateScale: 125,
  alternateGlassBlur: 150,
  alternateBackgroundBlur: 50,
  customAccent: "#4060a0",
  debugNavigation: { page: "settings", category: "debug" },
  debugGridCheckbox: ".debug-settings-options input[type=checkbox]",
  debugGridIndex: 1,
  debugGridOverlay: ".debug-grid-overlay",
  searchInput: ".global-search-box input",
  searchTarget: "themeBackgroundMode",
  searchResult: ".global-search-results .search-result-button",
  searchResultLabel: ".search-result-label",
  searchOpen: ".global-search.is-open",
  themeLabel: "label[for=themeBackgroundMode]",
  repeatOption: "--repetitions=",
  defaultRepetitions: 1,
  primaryDisplay: PRIMARY_DISPLAY,
  defaultSettings: Object.freeze({ theme: "dark", language: "ja", background: "none", layout: "cover", highContrast: false, placement: "left", sidebarMode: "labels", autoCollapse: false, scale: null, glassBlur: null, backgroundBlur: null, grid: false, display: PRIMARY_DISPLAY })
});
