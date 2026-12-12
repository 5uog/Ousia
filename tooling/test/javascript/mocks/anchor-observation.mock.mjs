/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/** @param {typeof import("../fixtures/settings/interface/motion-and-geometry.fixture.mjs").motionAndGeometryCases.settingsAnchorObservation} samples */
export function createAnchorObservationMock(samples, WORKSPACE_SCROLL_PROJECTION, expectedCategories, settingsCategoryTarget) {
  const observed = new Set();
  let scrollOffset = samples.initialScrollOffset;
  let sectionHeight = samples.initialSectionHeight;
  let disconnected = false;
  const workspace = {
    clientTop: samples.clientTop,
    contains: (heading) => [...headings.values()].includes(heading)
  };
  const headings = new Map();
  for (const [index, category] of expectedCategories.entries()) headings.set(settingsCategoryTarget(category), { index, parentElement: samples.parentElement() });
  const documentRoot = {
    querySelector: (selector) => selector === WORKSPACE_SCROLL_PROJECTION.source ? workspace : samples.missingWorkspaceElement,
    ownerDocument: {
      getElementById: (id) => headings.get(id) ?? null
    }
  };

  const callbacks = {
    layout: () => {},
    registration: null
  };
  const geometry = {
    register(read, options) {
      callbacks.registration = options;
      const run = () => {
        const write = read({
          rect: (element) => ({ top: element === workspace ? samples.workspaceTop : samples.initialHeadingTop + element.index * sectionHeight - scrollOffset }),
          style: () => (samples.workspaceStyle())
        });
        write?.();
      };
      callbacks.layout = run;
      return {
        observe: (element) => observed.add(element),
        run,
        disconnect() {
          disconnected = true;
          observed.clear();
        }
      };
    }
  };

  function setScrollOffset(offset) {
    scrollOffset = offset;
  }

  function setSectionHeight(height) {
    sectionHeight = height;
  }

  return {
    observed,
    headings,
    documentRoot,
    callbacks,
    geometry,
    setScrollOffset,
    setSectionHeight,
    isDisconnected: () => disconnected
  };
}
