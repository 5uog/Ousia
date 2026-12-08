/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { root, load } from "./runtime.fixture.mjs";

const { DEFAULT_SIDEBAR, SIDEBAR_WIDTH, isSidebarValues, restoreSidebar } = load(join(root, "src/config/settings/interface/sidebar.js"));

const { DEFAULT_PRESENTATION, isPresentationValues } = load(join(root, "src/config/settings/interface/presentation.js"));

const sidebarObserved = { width: SIDEBAR_WIDTH.initial, placement: true, mode: true, autoCollapse: true, order: true, hidden: true, favorites: true };

const { UI_SCALE, BASE_FONT_SIZE, DEFAULT_INTERFACE, NUMERIC_FONT_MODES, NUMERIC_FONT_PREFIX, UI_DENSITIES, isInterfaceValues } = load(join(root, "src/config/settings/interface/interface.js"));

function changeSidebar(application, change) {
  const before = application.snapshot();
  return application.setAppearance({
    expectedRevision: before.appearanceRevision,
    value: {
      ...before.appearance,
      sidebar: { ...before.appearance.sidebar, ...change }
    }
  });
}

function observeSidebar(application, snapshot, change = {}) {
  return application.confirmInterface({
    revision: snapshot.appearanceRevision,
    values: snapshot.appearance.typography,
    presentation: snapshot.appearance.presentation,
    sidebar: { ...sidebarObserved, ...change }
  });
}

export { DEFAULT_PRESENTATION, sidebarObserved, UI_SCALE, BASE_FONT_SIZE, DEFAULT_INTERFACE, NUMERIC_FONT_MODES, NUMERIC_FONT_PREFIX, UI_DENSITIES, isInterfaceValues, DEFAULT_SIDEBAR, SIDEBAR_WIDTH, isSidebarValues, restoreSidebar, changeSidebar, observeSidebar, isPresentationValues };
