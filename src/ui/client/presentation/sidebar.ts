/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SIDEBAR_PROJECTION } from "../../../config/ui/navigation/sidebar";
import { sameSidebarItems, visiblePages } from "../../../config/settings/interface/sidebar";
import type { SidebarMode, SidebarObservation, SidebarValues } from "../../../config/settings/interface/sidebar";
import { geometry } from "./geometry";
import type { GeometryMeasurements } from "./geometry";
import { observeCssEffects } from "./css-effects";
import { projectPixelLength, projectAttribute } from "./style-projection";
import { reportClientFailure } from "../state/transport";

type SidebarStructure = Readonly<{
  sidebar: HTMLElement | null;
  shell: HTMLElement | null;
  visible: readonly string[];
  pinned: readonly string[];
  labels: readonly HTMLElement[];
  search: Element | null;
  motionTargets: readonly Element[]
}>;

type StructureField = "visible" | "pinned" | "labels" | "search" | "motionTargets";
const structureSelectors = { visible: SIDEBAR_PROJECTION.page, pinned: SIDEBAR_PROJECTION.favorite, labels: SIDEBAR_PROJECTION.label, search: SIDEBAR_PROJECTION.search, motionTargets: SIDEBAR_PROJECTION.visibilityTargets } satisfies Record<StructureField, string>;
const structureFields = Object.keys(structureSelectors) as StructureField[];

function readSidebarStructure(root: HTMLElement, previous?: SidebarStructure, dirty?: ReadonlySet<StructureField>): SidebarStructure {
  const sidebar = root.querySelector<HTMLElement>(SIDEBAR_PROJECTION.selector);
  const shell = root.querySelector<HTMLElement>(SIDEBAR_PROJECTION.shell);
  const changed = (field: StructureField) => !previous || previous.sidebar !== sidebar || !dirty || dirty.has(field);
  const visible = !previous || changed("visible") ? Array.from(sidebar?.querySelectorAll<HTMLElement>(SIDEBAR_PROJECTION.page) ?? [], (element) => element.dataset.sidebarPage ?? "") : previous.visible;
  const pinned = !previous || changed("pinned") ? Array.from(sidebar?.querySelectorAll<HTMLElement>(SIDEBAR_PROJECTION.favorite) ?? [], (element) => element.dataset.sidebarFavorite ?? "") : previous.pinned;
  const labels = !previous || changed("labels") ? Array.from(sidebar?.querySelectorAll<HTMLElement>(SIDEBAR_PROJECTION.label) ?? []) : previous.labels;
  const search = !previous || changed("search") ? sidebar?.querySelector(SIDEBAR_PROJECTION.search) ?? null : previous.search;
  const motionTargets = !previous || changed("motionTargets") ? Array.from(sidebar?.querySelectorAll(SIDEBAR_PROJECTION.visibilityTargets) ?? []) : previous.motionTargets;
  return { sidebar, shell, visible, pinned, labels, search, motionTargets };
}

function effectiveMode(values: SidebarValues, { sidebar, shell }: SidebarStructure): SidebarMode | null {
  if (!sidebar || !shell) return null;

  const engaged = sidebar.dataset.sidebarPointer === "true" || sidebar.matches(SIDEBAR_PROJECTION.engaged);
  return values.mode === "icons" || (values.autoCollapse && !engaged) ? "icons" : "labels";
}

function projectSidebar(root: HTMLElement, values: SidebarValues, effective: SidebarMode | null) {
  projectPixelLength(root.style, SIDEBAR_PROJECTION.width, values.width);
  if (effective !== null) projectAttribute(root, SIDEBAR_PROJECTION.collapsedAttribute, String(effective === "icons"));
}

function readGeometry(values: SidebarValues, sidebar: HTMLElement, shell: HTMLElement, measurements: GeometryMeasurements) {
  const bounds = measurements.rect(sidebar);
  const columns = measurements.style(shell).gridTemplateColumns.split(/\s+/u).map(Number.parseFloat);
  const shellBounds = measurements.rect(shell);
  const right = values.placement === "right";
  const placement = shell.dataset.sidebarPlacement === values.placement && (right ? Math.abs(bounds.right - shellBounds.right) : Math.abs(bounds.left - shellBounds.left)) <= SIDEBAR_PROJECTION.tolerance;
  const column = columns[right ? columns.length - 1 : 0];
  const width = column !== undefined && bounds.width > 0 && Math.abs(bounds.width - column) <= SIDEBAR_PROJECTION.tolerance && bounds.width < shellBounds.width ? Math.round(bounds.width) : false as const;
  return { width, placement };
}

function touches(node: Node, selector: string) {
  return node instanceof Element && (node.matches(selector) || node.querySelector(selector) !== null);
}

export function observeSidebar(root: HTMLElement, values: SidebarValues, observe: (sidebar: SidebarObservation | null, measurements: GeometryMeasurements) => void) {
  let structure = readSidebarStructure(root);
  let structureChanged = false;
  const dirty = new Set<StructureField>();
  let geometryResult: ReturnType<typeof readGeometry> | undefined;
  let labelsRendered: boolean | undefined;
  let visible: readonly string[] | undefined;
  let pinned: readonly string[] | undefined;
  let order = false;
  let hidden = false;
  let favorites = false;
  let effective: SidebarMode | null | undefined;
  let viewportWidth: number | undefined;
  let widthProjection: string | undefined;
  let motionInvalidated = true;
  const changedMotionTargets = new Set<Element>();

  const inlineSizes = new WeakMap<Element, number>();

  function resizeGeometry(entry?: ResizeObserverEntry) {
    if (!entry) return;

    const size = entry.borderBoxSize.length === 1 ? entry.borderBoxSize[0]?.inlineSize : undefined;
    if (size !== undefined) {
      if (inlineSizes.get(entry.target) === size) return;
      inlineSizes.set(entry.target, size);
    }
    invalidateGeometry();
  }

  function invalidateGeometry() {
    geometryResult = undefined;
  }

  function changedMotion() {
    invalidateGeometry();
    labelsRendered = undefined;
    schedule();
  }

  function relevantTransition(target: Element, property: string) {
    return target === root ? property === SIDEBAR_PROJECTION.effectiveWidth : Boolean(structure.sidebar?.contains(target)) && SIDEBAR_PROJECTION.visibilityTransitions.includes(property);
  }

  const effects = observeCssEffects(root, (target, animation) => animation instanceof CSSTransition && relevantTransition(target, animation.transitionProperty), (event, target) => event instanceof TransitionEvent && relevantTransition(target, event.propertyName), changedMotion);
  const observation = geometry.register((measurements) => {
    mutationsChanged(mutations.takeRecords());
    if (structureChanged || dirty.size) {
      const next = readSidebarStructure(root, structure, dirty);
      if (structure.sidebar !== next.sidebar || structure.shell !== next.shell) {
        unbind(structure);
        bind(next);
        motionInvalidated = true;
        invalidateGeometry();
      }
      if (structure.labels !== next.labels) labelsRendered = undefined;
      if (structure.motionTargets !== next.motionTargets) {
        for (const target of next.motionTargets) if (!structure.motionTargets.includes(target)) changedMotionTargets.add(target);
      }
      structure = next;
      structureChanged = false;
      dirty.clear();
    }

    const nextMode = effectiveMode(values, structure);
    const modeChanged = effective !== nextMode || root.getAttribute(SIDEBAR_PROJECTION.collapsedAttribute) !== String(nextMode === "icons");
    const widthChanged = widthProjection !== root.style.getPropertyValue(SIDEBAR_PROJECTION.width);
    const viewportChanged = viewportWidth !== measurements.viewport.width;
    const refreshWidth = motionInvalidated || modeChanged || widthChanged || viewportChanged;
    if (modeChanged || widthChanged || viewportChanged) invalidateGeometry();
    if (modeChanged) labelsRendered = undefined;
    effective = nextMode;
    viewportWidth = measurements.viewport.width;

    return () => {
      projectSidebar(root, values, nextMode);
      widthProjection = root.style.getPropertyValue(SIDEBAR_PROJECTION.width);
      return (stage) => {
        if (refreshWidth) effects.refresh(root);
        if (motionInvalidated && structure.sidebar) effects.refresh(structure.sidebar, true);
        else {
          if (modeChanged) for (const target of structure.motionTargets) changedMotionTargets.add(target);
          for (const target of changedMotionTargets) effects.refresh(target);
        }
        changedMotionTargets.clear();
        motionInvalidated = false;
        observe(readProjection(stage), stage);
      };
    };
  }, { resize: true, frame: true, invalidate: resizeGeometry, failure: reportClientFailure });

  function readProjection(measurements: GeometryMeasurements): SidebarObservation | null {
    const { sidebar, shell, labels, search } = structure;
    if (!sidebar || !shell || effective === null || effective === undefined) return { width: false, placement: false, mode: false, autoCollapse: false, order: false, hidden: false, favorites: false };
    if (effects.some((animation) => animation.playState === "running")) return null;
    if (Boolean(search) !== (effective === "labels")) return null;

    const rootStyle = measurements.style(root);
    const requested = Number.parseFloat(rootStyle.getPropertyValue(SIDEBAR_PROJECTION.width));
    geometryResult ??= readGeometry(values, sidebar, shell, measurements);
    const width = requested !== values.width || geometryResult.width === false ? false : effective === "icons" ? null : geometryResult.width;

    const mode = effective;
    labelsRendered ??= labels.length > 0 && labels.every((label) => (measurements.style(label).visibility === "hidden") === (mode === "icons"));
    const rendered = labelsRendered && rootStyle.getPropertyValue(SIDEBAR_PROJECTION.effectiveMode).trim() === mode;
    const appliedMode = shell.dataset.sidebarMode !== values.mode || !rendered ? false : mode !== values.mode ? null : true;
    const autoCollapse = shell.dataset.sidebarAuto === String(values.autoCollapse) && rendered;

    if (visible !== structure.visible) {
      visible = structure.visible;
      order = sameSidebarItems(visible, visiblePages(values));
      hidden = values.order.every((page) => structure.visible.includes(page) !== values.hidden.includes(page));
    }
    if (pinned !== structure.pinned) {
      pinned = structure.pinned;
      favorites = sameSidebarItems(pinned, values.favorites);
    }
    return { width, placement: geometryResult.placement, mode: appliedMode, autoCollapse, order, hidden, favorites };
  }

  function schedule() {
    observation.request();
  }

  function enter() {
    if (structure.sidebar) projectAttribute(structure.sidebar, "data-sidebar-pointer", "true");
    schedule();
  }

  function leave() {
    if (structure.sidebar) projectAttribute(structure.sidebar, "data-sidebar-pointer", "false");
    schedule();
  }

  function bind({ sidebar, shell }: SidebarStructure) {
    if (sidebar) observation.observe(sidebar, "border-box");
    if (shell) observation.observe(shell, "border-box");
    sidebar?.addEventListener("pointerenter", enter);
    sidebar?.addEventListener("pointerleave", leave);
    sidebar?.addEventListener("pointercancel", leave);
  }

  function unbind({ sidebar, shell }: SidebarStructure) {
    if (sidebar) {
      inlineSizes.delete(sidebar);
      observation.unobserve(sidebar);
    }
    if (shell) {
      inlineSizes.delete(shell);
      observation.unobserve(shell);
    }
    sidebar?.removeEventListener("pointerenter", enter);
    sidebar?.removeEventListener("pointerleave", leave);
    sidebar?.removeEventListener("pointercancel", leave);
  }

  function mutationsChanged(records: readonly MutationRecord[]) {
    let relevant = false;
    for (const record of records) {
      if (record.type === "attributes") {
        if (!(record.target instanceof Element)) continue;
        const target = record.target;
        if (record.attributeName === "class" && (target === structure.shell || target === structure.sidebar || target.matches(SIDEBAR_PROJECTION.shell) || target.matches(SIDEBAR_PROJECTION.selector))) {
          structureChanged = true;
          relevant = true;
        }
        if (target === structure.shell || target === root) {
          if (record.attributeName === "style" && target === root && widthProjection === root.style.getPropertyValue(SIDEBAR_PROJECTION.width)) continue;
          invalidateGeometry();
          labelsRendered = undefined;
          motionInvalidated = record.attributeName === "data-motion-enabled" || motionInvalidated;
          relevant = true;
          continue;
        }
        if (!structure.sidebar?.contains(target)) continue;
        relevant = true;
        if (record.attributeName === "data-sidebar-page") dirty.add("visible");
        if (record.attributeName === "data-sidebar-favorite") dirty.add("pinned");
        if (record.attributeName === "class") {
          const oldClasses = (record.oldValue ?? "").split(/\s+/u);
          for (const field of ["labels", "search", "motionTargets"] as const) {
            const selectors = structureSelectors[field].split(", ");
            if (selectors.some((selector) => target.matches(selector) !== oldClasses.includes(selector.slice(1)))) dirty.add(field);
          }
          // Search result transitions depend on the search container's class.
          for (const element of structure.motionTargets) if (target === element || target.contains(element)) changedMotionTargets.add(element);
        }
        if (record.attributeName === "data-search-exiting") {
          if (structure.search) changedMotionTargets.add(structure.search);
          labelsRendered = undefined;
        }
        if (record.attributeName === "style" || record.attributeName === "hidden" || record.attributeName === "class") {
          labelsRendered = undefined;
          invalidateGeometry();
        }
        continue;
      }
      const changed = [...record.addedNodes, ...record.removedNodes];
      if (changed.some((node) => touches(node, SIDEBAR_PROJECTION.selector) || touches(node, SIDEBAR_PROJECTION.shell))) {
        structureChanged = true;
        relevant = true;
        continue;
      }
      if (!structure.sidebar?.contains(record.target)) continue;
      relevant = true;
      for (const field of structureFields) if (changed.some((node) => touches(node, structureSelectors[field]))) dirty.add(field);
    }
    return relevant;
  }

  const mutations = new MutationObserver((records) => {
    effects.prune();
    if (mutationsChanged(records)) schedule();
  });
  mutations.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: [SIDEBAR_PROJECTION.expandedAttribute, "data-sidebar-page", "data-sidebar-favorite", "data-sidebar-placement", "data-sidebar-mode", "data-sidebar-auto", SIDEBAR_PROJECTION.collapsedAttribute, "data-motion-enabled", "data-density", "data-search-exiting", "class", "style", "hidden"]
  });
  bind(structure);
  window.addEventListener("blur", leave);
  window.addEventListener("focusin", schedule);
  window.addEventListener("focusout", schedule);
  observation.run();

  return {
    schedule,
    refresh() {
      invalidateGeometry();
      labelsRendered = undefined;
      motionInvalidated = true;
      observation.run();
    },
    disconnect() {
      unbind(structure);
      observation.disconnect();
      effects.disconnect();
      mutations.disconnect();
      window.removeEventListener("blur", leave);
      window.removeEventListener("focusin", schedule);
      window.removeEventListener("focusout", schedule);
    }
  };
}
