/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { INTERFACE_PROPERTIES } from "../../../config/ui/layout/typography";
import { geometry } from "../layout/measurement-coordinator";
import type { GeometryMeasurements, GeometryRead } from "../layout/measurement-coordinator";

export function observePopup(anchor: HTMLElement, element: HTMLElement, read: (measurements: GeometryMeasurements, invalidate: boolean, close: () => void) => ReturnType<GeometryRead>, close: () => void) {
  const root = document.documentElement;
  let invalidated = true;
  let visible = true;
  let dependencies = layoutDependencies();
  let pixelRatio = window.devicePixelRatio;
  const observation = geometry.register((measurements) => {
    const dirty = invalidated || pixelRatio !== window.devicePixelRatio || measurements.borderBox(element) !== undefined;
    pixelRatio = window.devicePixelRatio;
    invalidated = false;
    if (!anchor.isConnected || !element.isConnected) return dismiss;

    return read(measurements, dirty, dismiss);
  }, { resize: true, scroll: true });

  function dismiss() {
    visible = false;
    close();
  }

  function layoutDependencies() {
    return [root.style.getPropertyValue(INTERFACE_PROPERTIES.fontSize), root.style.getPropertyValue(INTERFACE_PROPERTIES.fontFamily), root.lang, root.dataset.density, root.dataset.scrollbars];
  }

  function invalidate() {
    invalidated = true;
    observation.request();
  }

  const content = new MutationObserver(invalidate);
  content.observe(element, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["class", "hidden", "lang"]
  });

  const settings = new MutationObserver(() => {
    const next = layoutDependencies();
    if (next.every((value, index) => value === dependencies[index])) return;

    dependencies = next;
    invalidate();
  });
  settings.observe(root, {
    attributes: true,
    attributeFilter: ["style", "lang", "data-density", "data-scrollbars"]
  });

  document.fonts.addEventListener("loadingdone", invalidate);
  document.fonts.addEventListener("loadingerror", invalidate);

  observation.observe(anchor);
  observation.observe(element);

  observation.run();

  return {
    visible,
    disconnect() {
      content.disconnect();
      settings.disconnect();

      document.fonts.removeEventListener("loadingdone", invalidate);
      document.fonts.removeEventListener("loadingerror", invalidate);
      observation.disconnect();
    }
  };
}
