/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/** @param {typeof import("../fixtures/settings/interface/motion-and-geometry.fixture.mjs").motionAndGeometryCases.settingsWorkspaceScroll} samples */
export function createWorkspaceScrollMock(samples, WORKSPACE_SCROLL_PROJECTION) {
  const observed = new Set();
  const properties = new Map();
  const sourceProperties = new Map();
  const source = Object.assign(new EventTarget(), {
    children: samples.initialChildren(),
    scrollLeft: samples.initialScrollLeft,
    scrollTop: samples.initialScrollTop,
    scrollWidth: samples.initialScrollWidth,
    scrollHeight: samples.initialScrollHeight,
    clientWidth: samples.clientWidth,
    clientHeight: samples.clientHeight,
    offsetWidth: samples.offsetWidth,
    style: {
      getPropertyValue: (property) => sourceProperties.get(property) ?? samples.missingStyleProperty,
      setProperty: (property, value) => sourceProperties.set(property, value),
      removeProperty: (property) => sourceProperties.delete(property)
    }
  });

  const scrollbars = Object.assign(new EventTarget(), {
    scrollLeft: samples.initialScrollLeft,
    scrollTop: samples.initialScrollTop,
    style: {
      getPropertyValue: (property) => properties.get(property) ?? samples.missingStyleProperty,
      setProperty: (property, value) => properties.set(property, value),
      removeProperty: (property) => properties.delete(property)
    }
  });

  const style = {
    borderLeftWidth: samples.borderLeftWidth,
    borderRightWidth: samples.borderRightWidth,
    overflowX: samples.overflowX,
    overflowY: samples.overflowY,
    getPropertyValue: (property) => property === WORKSPACE_SCROLL_PROJECTION.scrollbarSize ? samples.scrollbarThickness : samples.missingStyleProperty
  };
  /** @type {{ mutate?: (records: { target: EventTarget; type: string }[]) => void }} */
  const callbacks = {};
  let disconnected = false;
  let mutationDisconnected = false;

  const geometry = {
    register(read) {
      const run = () => {
        let next = read;
        while (next) next = next({
          style: () => style
        })?.();
      };

      return {
        observe: (element) => observed.add(element),
        unobserve: (element) => observed.delete(element),
        request: run,
        run,
        disconnect() {
          disconnected = true;
          observed.clear();
        }
      };
    }
  };

  class Observer {
    /** @param {NonNullable<typeof callbacks.mutate>} callback */
    constructor(callback) {
      callbacks.mutate = callback;
    }

    observe() {}

    disconnect() {
      mutationDisconnected = true;
    }
  }

  return {
    observed,
    properties,
    sourceProperties,
    source,
    scrollbars,
    callbacks,
    geometry,
    Observer,
    isDisconnected: () => disconnected,
    isMutationDisconnected: () => mutationDisconnected
  };
}
