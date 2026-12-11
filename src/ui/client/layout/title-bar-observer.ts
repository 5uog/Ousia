/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { desktop, reportClientFailure } from "../state/transport";

type WindowControlsOverlay = EventTarget & {
  readonly visible: boolean
};

export function observeTitleBar(overlay?: WindowControlsOverlay): () => void {
  let latest: {
    visible: boolean
  } | undefined;

  function observe() {
    const visible = overlay?.visible === true;
    if (latest?.visible === visible) return;

    const request = { visible };
    latest = request;
    void desktop.observeTitleBar(visible).then((result) => {
      if (!result.ok && latest === request) latest = undefined;
    }).catch((error) => {
      if (latest !== request) return;

      latest = undefined;
      reportClientFailure(error);
    });
  }

  overlay?.addEventListener("geometrychange", observe);
  observe();

  return () => {
    latest = undefined;
    overlay?.removeEventListener("geometrychange", observe);
  };
}
