/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SIDEBAR_PROJECTION } from "../../../config/ui/navigation/sidebar";
import { sameSidebarItems, visiblePages } from "../../../config/settings/interface/sidebar";
import type { SidebarObservation, SidebarValues } from "../../../config/settings/interface/sidebar";
import { projectPixelLength, projectAttribute } from "./style-projection";

export type SidebarStructure = Readonly<{
  sidebar: HTMLElement | null;
  shell: HTMLElement | null;
  visible: readonly string[];
  pinned: readonly string[];
  labels: readonly HTMLElement[]
}>;

function readSidebarStructure(root: HTMLElement): SidebarStructure {
  const sidebar = root.querySelector<HTMLElement>(SIDEBAR_PROJECTION.selector);
  const shell = root.querySelector<HTMLElement>(SIDEBAR_PROJECTION.shell);
  const visible = Array.from(sidebar?.querySelectorAll<HTMLElement>(SIDEBAR_PROJECTION.page) ?? [], (element) => element.dataset.sidebarPage ?? "");
  const pinned = Array.from(sidebar?.querySelectorAll<HTMLElement>(SIDEBAR_PROJECTION.favorite) ?? [], (element) => element.dataset.sidebarFavorite ?? "");
  const labels = Array.from(sidebar?.querySelectorAll<HTMLElement>(SIDEBAR_PROJECTION.label) ?? []);
  return { sidebar, shell, visible, pinned, labels };
}

export function projectSidebar(root: HTMLElement, values: SidebarValues, structure: SidebarStructure) {
  projectPixelLength(root.style, SIDEBAR_PROJECTION.width, values.width);

  const { sidebar, shell } = structure;
  if (!sidebar || !shell) return null;

  const engaged = sidebar.dataset.sidebarPointer === "true" || sidebar.matches(SIDEBAR_PROJECTION.engaged);
  const effective = values.mode === "icons" || (values.autoCollapse && !engaged) ? "icons" : "labels";
  const collapsed = String(effective === "icons");
  projectAttribute(root, "data-sidebar-collapsed", collapsed);
  return effective;
}

export function observeSidebarProjection(root: HTMLElement, values: SidebarValues, structure: SidebarStructure, effective: ReturnType<typeof projectSidebar>, rootStyle: CSSStyleDeclaration): SidebarObservation | null {
  const { sidebar, shell, visible, pinned, labels } = structure;
  if (!sidebar || !shell || effective === null) return { width: false, placement: false, mode: false, autoCollapse: false, order: false, hidden: false, favorites: false };

  if (root.getAnimations().some((animation) => animation instanceof CSSTransition && animation.transitionProperty === SIDEBAR_PROJECTION.effectiveWidth && animation.playState === "running")) return null;
  if (sidebar.getAnimations({ subtree: true }).some((animation) => animation instanceof CSSTransition && SIDEBAR_PROJECTION.visibilityTransitions.includes(animation.transitionProperty) && animation.playState === "running")) return null;
  const bounds = sidebar.getBoundingClientRect();
  const columns = getComputedStyle(shell).gridTemplateColumns.split(/\s+/u).map(Number.parseFloat);
  const shellBounds = shell.getBoundingClientRect();
  const requested = Number.parseFloat(rootStyle.getPropertyValue(SIDEBAR_PROJECTION.width));
  const right = values.placement === "right";
  const placement = shell.dataset.sidebarPlacement === values.placement && (right ? Math.abs(bounds.right - shellBounds.right) : Math.abs(bounds.left - shellBounds.left)) <= SIDEBAR_PROJECTION.tolerance;
  const column = columns[right ? columns.length - 1 : 0];
  const widthMatches = column !== undefined && requested === values.width && bounds.width > 0 && Math.abs(bounds.width - column) <= SIDEBAR_PROJECTION.tolerance && bounds.width < shellBounds.width;
  const width = !widthMatches ? false : effective === "icons" ? null : Math.round(bounds.width);

  const search = sidebar.querySelector(SIDEBAR_PROJECTION.search);
  if (Boolean(search) !== (effective === "labels")) return null;

  const rendered = rootStyle.getPropertyValue(SIDEBAR_PROJECTION.effectiveMode).trim() === effective && labels.length > 0 && labels.every((label) => (getComputedStyle(label).visibility === "hidden") === (effective === "icons"));
  const mode = shell.dataset.sidebarMode !== values.mode || !rendered ? false : effective !== values.mode ? null : true;
  const autoCollapse = shell.dataset.sidebarAuto === String(values.autoCollapse) && rendered;

  const order = sameSidebarItems(visible, visiblePages(values));
  const hidden = values.order.every((page) => visible.includes(page) !== values.hidden.includes(page));

  const favorites = sameSidebarItems(pinned, values.favorites);

  return { width, placement, mode, autoCollapse, order, hidden, favorites };
}

export function observeSidebar(root: HTMLElement, observe: (structure: SidebarStructure) => void): () => void {
  let structure = readSidebarStructure(root);
  let frame: number | undefined;
  let invalidated = false;
  const resize = new ResizeObserver(schedule);

  function schedule() {
    if (frame !== undefined) return;

    frame = window.requestAnimationFrame(() => {
      frame = undefined;
      if (invalidated) {
        const next = readSidebarStructure(root);
        if (structure.sidebar !== next.sidebar || structure.shell !== next.shell) {
          unbind(structure);
          bind(next);
        }
        structure = next;
        invalidated = false;
      }
      observe(structure);
    });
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
    if (sidebar) resize.observe(sidebar);
    if (shell) resize.observe(shell);
    sidebar?.addEventListener("pointerenter", enter);
    sidebar?.addEventListener("pointerleave", leave);
    sidebar?.addEventListener("pointercancel", leave);
  }

  function unbind({ sidebar, shell }: SidebarStructure) {
    if (sidebar) resize.unobserve(sidebar);
    if (shell) resize.unobserve(shell);
    sidebar?.removeEventListener("pointerenter", enter);
    sidebar?.removeEventListener("pointerleave", leave);
    sidebar?.removeEventListener("pointercancel", leave);
  }

  const selector = [SIDEBAR_PROJECTION.selector, SIDEBAR_PROJECTION.shell, SIDEBAR_PROJECTION.page, SIDEBAR_PROJECTION.favorite, SIDEBAR_PROJECTION.label].join(", ");
  const mutations = new MutationObserver((records) => {
    let relevant = false;
    for (const record of records) {
      if (record.type === "attributes") {
        if (!structure.sidebar?.contains(record.target)) continue;
        relevant = true;
        if (record.attributeName !== SIDEBAR_PROJECTION.expandedAttribute) {
          if (record.attributeName !== "class" || (record.target instanceof Element && record.target.matches(SIDEBAR_PROJECTION.label) !== (record.oldValue ?? "").split(/\s+/u).includes(SIDEBAR_PROJECTION.label.slice(1)))) invalidated = true;
        }
        continue;
      }
      const changed = [...record.addedNodes, ...record.removedNodes];
      if (changed.some((node) => node instanceof Element && (node.matches(selector) || node.querySelector(selector)))) {
        invalidated = true;
        relevant = true;
      } else if (structure.sidebar?.contains(record.target)) relevant = true;
    }
    if (relevant) schedule();
  });
  mutations.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: [SIDEBAR_PROJECTION.expandedAttribute, "data-sidebar-page", "data-sidebar-favorite", "class"]
  });
  bind(structure);
  window.addEventListener("blur", leave);
  window.addEventListener("focusin", schedule);
  window.addEventListener("focusout", schedule);
  window.addEventListener("resize", schedule);
  root.addEventListener("transitionend", schedule);
  root.addEventListener("transitioncancel", schedule);
  observe(structure);

  return () => {
    if (frame !== undefined) window.cancelAnimationFrame(frame);
    unbind(structure);
    resize.disconnect();
    mutations.disconnect();
    window.removeEventListener("blur", leave);
    window.removeEventListener("focusin", schedule);
    window.removeEventListener("focusout", schedule);
    window.removeEventListener("resize", schedule);
    root.removeEventListener("transitionend", schedule);
    root.removeEventListener("transitioncancel", schedule);
  };
}
