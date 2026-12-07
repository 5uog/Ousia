/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { AUTOMATION } from "../../config/automation.mjs";
import { MODES } from "../../config/contract.mjs";

/** @param {string} platform @param {any[]} [displays] @param {number} [repetitions] */
export function createPlan(platform, displays = [], repetitions = AUTOMATION.defaultRepetitions) {
  const defaults = { theme: "dark", language: "ja", background: "none", layout: "cover", highContrast: false, placement: "left", sidebarMode: "labels", autoCollapse: false, scale: null, glassBlur: null, backgroundBlur: null, grid: false, display: AUTOMATION.primaryDisplay };
  const plan = [];
  const add = (label, overrides, scenarios) => {
    const settings = { ...defaults, ...overrides };
    for (const { name, mode, edge = null, popup = false } of scenarios) {
      plan.push({ condition: `${label}-${name}${edge ? `-${edge}` : ""}${popup ? "-popup" : ""}`, name, mode, edge, popup, settings, supported: name !== AUTOMATION.nativeResize || platform === "win32" });
    }
  };
  const both = (name, edge = null) => MODES.map((mode) => ({ name, mode, edge }));
  for (const background of AUTOMATION.backgroundVariants) {
    const edges = background === "png" ? AUTOMATION.edgeNames : AUTOMATION.coreEdges;
    add(`dark-ja-${background}`, { background }, [...both("programmatic-resize"), ...both("idle"), ...both("scroll"), ...edges.flatMap((edge) => both(AUTOMATION.nativeResize, edge)), ...(background === "gif" ? [] : [
      { name: "pixels", mode: "low" }
    ])]);
  }
  add("search-png", { background: "png" }, [...both("search"), ...both("programmatic-resize").map((entry) => ({ ...entry, popup: true })), ...both(AUTOMATION.nativeResize, "bottom-right").map((entry) => ({ ...entry, popup: true }))]);
  add("gif-still", { background: "gif-still" }, [
    { name: "pixels", mode: "low" }
  ]);
  /** @type {[string, Record<string, any>][]} */
  const variants = [
    [
      "light-en",
      { theme: "light", language: "en" }
    ],
    [
      "custom",
      { theme: "custom" }
    ],
    [
      "high-contrast",
      { highContrast: true }
    ],
    ...Object.keys(AUTOMATION.backgroundLayouts).filter((layout) => layout !== defaults.layout).map((layout) => /** @type {[string, Record<string, any>]} */ ([
      `layout-${layout}`,
      { layout }
    ])),
    [
      "glass",
      { glassBlur: AUTOMATION.alternateGlassBlur, backgroundBlur: AUTOMATION.alternateBackgroundBlur }
    ],
    [
      "right",
      { placement: "right" }
    ],
    [
      "icons",
      { sidebarMode: "icons" }
    ],
    [
      "auto-collapse",
      { autoCollapse: true }
    ],
    [
      "scaled",
      { scale: AUTOMATION.alternateScale }
    ],
    [
      "grid",
      { grid: true }
    ]
  ];
  for (const [label, overrides] of variants) add(label, { background: "png", ...overrides }, [
    { name: "scroll", mode: "detailed" },
    { name: AUTOMATION.nativeResize, edge: "bottom-right", mode: "detailed" },
    { name: "pixels", mode: "low" }
  ]);
  for (const display of displays.filter(({ primary }) => !primary)) add(`display-${display.id}`, { background: "png", display: display.id }, [
    ...both("programmatic-resize"),
    ...both(AUTOMATION.nativeResize, "bottom-right"),
    { name: "pixels", mode: "low" }
  ]);
  return Array.from({ length: repetitions }, (_, repetition) => plan.map((entry) => ({ ...entry, repetition: repetition + 1 }))).flat().map((entry, index) => ({ ...entry, index: index + 1 }));
}

/** @param {string[]} args */
export function automationOptions(args) {
  const options = args.filter((arg) => arg.startsWith(AUTOMATION.repeatOption));
  const repetitions = options.length ? Number(options[0].slice(AUTOMATION.repeatOption.length)) : AUTOMATION.defaultRepetitions;
  if (options.length > 1 || !Number.isSafeInteger(repetitions) || repetitions < 1) return null;
  return { repetitions, nativeArgs: args.filter((arg) => !arg.startsWith(AUTOMATION.repeatOption)) };
}
