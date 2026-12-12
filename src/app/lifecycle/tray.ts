/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { Menu, Tray } from "electron";
import type { NativeImage } from "electron";
import { DESKTOP_PLATFORMS } from "../../constants/desktop-platform";
import { MACOS_TRAY_ICON_SIZE } from "../../config/app/desktop/platform";
import { translate } from "../../config/shared/messages/catalog";
import type { Application } from "../startup/composition";

function trayImage(image: NativeImage) {
  return process.platform === DESKTOP_PLATFORMS.mac ? image.resize({ width: MACOS_TRAY_ICON_SIZE, height: MACOS_TRAY_ICON_SIZE, quality: "best" }) : image;
}

export function createTray(icon: () => NativeImage, application: Application, reveal: () => void, quit: () => void) {
  let currentIcon = icon();
  const tray = new Tray(trayImage(currentIcon));
  const { product } = application.snapshot();
  let currentLanguage = application.snapshot().appearance.language;

  function update() {
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: translate(currentLanguage, {
        id: "ui.open",
        params: { product }
      }), click: reveal },
      { type: "separator" },
      { label: translate(currentLanguage, { id: "ui.quit" }), click: quit }
    ]));
  }

  try {
    tray.setToolTip(product);
    tray.on("click", reveal);
    update();
  } catch (error) {
    tray.destroy();
    throw error;
  }

  const unsubscribe = application.subscribe(({ appearance }) => {
    if (tray.isDestroyed()) return;

    const nextIcon = icon();
    if (nextIcon !== currentIcon) {
      tray.setImage(trayImage(nextIcon));
      currentIcon = nextIcon;
    }

    if (appearance.language !== currentLanguage) {
      currentLanguage = appearance.language;
      update();
    }
  });

  return {
    visible: () => !tray.isDestroyed(),
    dispose() {
      unsubscribe();
      if (!tray.isDestroyed()) tray.destroy();
    }
  };
}

export function createTrayController(icon: () => NativeImage, application: Application, reveal: () => void, quit: () => void) {
  let current: ReturnType<typeof createTray> | null = null;
  const visible = () => current?.visible() ?? false;

  function setVisible(value: boolean) {
    if (current && (!value || !current.visible())) {
      current.dispose();
      current = null;
    }
    if (value && !current) current = createTray(icon, application, reveal, quit);

    return visible();
  }

  return {
    setVisible,
    visible,
    dispose: () => setVisible(false)
  };
}
