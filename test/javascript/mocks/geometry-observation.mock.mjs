/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/** @param {typeof import("../fixtures/settings/interface/motion-and-geometry.fixture.mjs").motionAndGeometryCases.settingsGeometryObservation} samples */
export function createGeometryObservationMock(samples) {
  const listeners = new Map();
  const notifications = [];
  const events = [];
  const element = {
    getBoundingClientRect() {
      events.push(samples.rectangleEvent);
      return samples.elementRectangle();
    }
  };
  const mockWindow = {
    innerWidth: samples.innerWidth,
    innerHeight: samples.innerHeight,
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: (name) => listeners.delete(name)
  };

  class Observer {
    constructor(callback) {
      notifications.push(callback);
    }
    observe() {}
    unobserve() {}
    disconnect() {
      events.push(samples.disconnectEvent);
    }
  }

  const getComputedStyle = () => {
    events.push(samples.styleReadEvent);
    return samples.elementComputedStyle();
  };

  return { listeners, notifications, events, element, mockWindow, Observer, getComputedStyle };
}

/** @param {typeof import("../fixtures/settings/interface/motion-and-geometry.fixture.mjs").motionAndGeometryCases.settingsGeometryObservation} samples */
export function createShellGeometryMock(samples, SHELL_GEOMETRY_PROJECTION) {
  let footerHeight = samples.initialFooterHeight;
  const footer = {
    getBoundingClientRect: () => ({ height: footerHeight })
  };

  const elements = new Map([
    [SHELL_GEOMETRY_PROJECTION.footer, footer]
  ]);
  const projected = new Map();
  const documentRoot = {
    querySelector: (selector) => elements.get(selector) ?? null,
    style: {
      getPropertyValue: (property) => projected.get(property) ?? "",
      setProperty: (property, value) => projected.set(property, value),
      removeProperty: (property) => projected.delete(property)
    }
  };

  function resizeFooter(height) {
    footerHeight = height;
    return height;
  }

  return { footer, elements, projected, documentRoot, resizeFooter };
}
