/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { root, load } from "./runtime.fixture.mjs";

const { DESKTOP_SETTINGS, DESKTOP_SETTING_IDS, desktopSettingTarget } = load(join(root, "src/config/settings/desktop/desktop.js"));

const { createDesktopSettings } = load(join(root, "src/app/startup/settings/desktop-settings.js"));

const { WINDOW_GEOMETRY, fitWindowGeometry, resolveDisplay } = load(join(root, "src/config/settings/desktop/window-geometry.js"));

const { WINDOW, TOPMOST_CONFIRMATION, SPLASH } = load(join(root, "src/config/app/desktop/window.js"));

const { WINDOW_OPACITY_PERCENT, FOLLOW_ACTIVE_OPACITY, opacityFraction } = load(join(root, "src/config/app/desktop/window.js"));

const { createWindowOpacity, connectWindowOpacity } = load(join(root, "src/app/lifecycle/windows/presentation/opacity.js"));

const { createWindowTopmost } = load(join(root, "src/app/lifecycle/windows/state/topmost.js"));

const { createWindowSizeLock } = load(join(root, "src/app/lifecycle/windows/state/size-lock.js"));

const { createLinuxLogin } = load(join(root, "src/app/lifecycle/login/linux-login.js"));

const { LOGIN_ENTRY, loginEntry, desktopEntryExec } = load(join(root, "src/config/app/desktop/login.js"));

const { PRODUCT } = load(join(root, "src/config/app/paths.js"));

const { DESKTOP_PLATFORMS } = load(join(root, "src/config/app/desktop/platform.js"));

const { applyStartupWindowState } = load(join(root, "src/app/lifecycle/windows/state/startup-state.js"));

function topmostFixture() {
  let effective = false;
  let visible = true;
  let minimized = false;
  let destroyed = false;
  let accept = true;
  let delayed = false;
  let ignoreFirst = false;
  let attempts = 0;
  let reads = 0;
  let desired = false;
  const delayedObservations = 4;
  const window = {
    isDestroyed: () => destroyed,
    isVisible: () => visible,
    isMinimized: () => minimized,
    setAlwaysOnTop(value) {
      attempts += 1;
      desired = value;
      reads = 0;
      if (accept && !delayed && (!ignoreFirst || attempts > 1)) effective = value;
    },
    isAlwaysOnTop() {
      if (accept && delayed && ++reads >= delayedObservations) effective = desired;
      return effective;
    }
  };
  return {
    window,
    attempts: () => attempts,
    delayApplication: () => {
      delayed = true;
    },
    rejectApplication: () => {
      accept = false;
    },
    ignoreFirstApplication: () => {
      ignoreFirst = true;
    },
    acceptApplication: () => {
      accept = true;
      delayed = false;
    },
    setVisible: (value) => {
      visible = value;
    },
    setMinimized: (value) => {
      minimized = value;
    },
    destroy: () => {
      destroyed = true;
    }
  };
}

export { DESKTOP_SETTINGS, DESKTOP_SETTING_IDS, desktopSettingTarget, createDesktopSettings, WINDOW_GEOMETRY, fitWindowGeometry, resolveDisplay, WINDOW, createLinuxLogin, LOGIN_ENTRY, loginEntry, desktopEntryExec, PRODUCT, DESKTOP_PLATFORMS, applyStartupWindowState, SPLASH, WINDOW_OPACITY_PERCENT, FOLLOW_ACTIVE_OPACITY, TOPMOST_CONFIRMATION, createWindowTopmost, topmostFixture, opacityFraction, createWindowOpacity, connectWindowOpacity, createWindowSizeLock };
