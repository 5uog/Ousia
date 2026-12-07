/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SIDEBAR_PROJECTION } from "../../../config/ui/navigation/sidebar";
import { sameSidebarItems, visiblePages } from "../../../config/settings/interface/sidebar";
import type { SidebarObservation, SidebarValues } from "../../../config/settings/interface/sidebar";
import { projectPixelLength, projectAttribute } from "./style-projection";

export function projectSidebar(root: HTMLElement, values: SidebarValues): SidebarObservation | null {
  projectPixelLength(root.style, SIDEBAR_PROJECTION.width, values.width);

  const sidebar = root.querySelector<HTMLElement>(SIDEBAR_PROJECTION.selector);
  const shell = root.querySelector<HTMLElement>(SIDEBAR_PROJECTION.shell);
  if (!sidebar || !shell) return { width: false, placement: false, mode: false, autoCollapse: false, order: false, hidden: false, favorites: false };

  const engaged = sidebar.dataset.sidebarPointer === "true" || sidebar.matches(SIDEBAR_PROJECTION.engaged);
  const effective = values.mode === "icons" || (values.autoCollapse && !engaged) ? "icons" : "labels";
  const collapsed = String(effective === "icons");
  projectAttribute(root, "data-sidebar-collapsed", collapsed);

  const bounds = sidebar.getBoundingClientRect();
  if (root.getAnimations().some((animation) => animation instanceof CSSTransition && animation.transitionProperty === SIDEBAR_PROJECTION.effectiveWidth && animation.playState === "running")) return null;
  if (sidebar.getAnimations({ subtree: true }).some((animation) => animation instanceof CSSTransition && SIDEBAR_PROJECTION.visibilityTransitions.includes(animation.transitionProperty) && animation.playState === "running")) return null;
  const columns = getComputedStyle(shell).gridTemplateColumns.split(/\s+/u).map(Number.parseFloat);
  const shellBounds = shell.getBoundingClientRect();
  const rootStyle = getComputedStyle(root);
  const requested = Number.parseFloat(rootStyle.getPropertyValue(SIDEBAR_PROJECTION.width));
  const right = values.placement === "right";
  const placement = shell.dataset.sidebarPlacement === values.placement && (right ? Math.abs(bounds.right - shellBounds.right) : Math.abs(bounds.left - shellBounds.left)) <= SIDEBAR_PROJECTION.tolerance;
  const column = columns[right ? columns.length - 1 : 0];
  const widthMatches = column !== undefined && requested === values.width && bounds.width > 0 && Math.abs(bounds.width - column) <= SIDEBAR_PROJECTION.tolerance && bounds.width < shellBounds.width;
  const width = !widthMatches ? false : effective === "icons" ? null : Math.round(bounds.width);

  const search = sidebar.querySelector(SIDEBAR_PROJECTION.search);
  if (Boolean(search) !== (effective === "labels")) return null;

  const labels = Array.from(sidebar.querySelectorAll<HTMLElement>(SIDEBAR_PROJECTION.label));
  const rendered = rootStyle.getPropertyValue(SIDEBAR_PROJECTION.effectiveMode).trim() === effective && labels.length > 0 && labels.every((label) => (getComputedStyle(label).visibility === "hidden") === (effective === "icons"));
  const mode = shell.dataset.sidebarMode !== values.mode || !rendered ? false : effective !== values.mode ? null : true;
  const autoCollapse = shell.dataset.sidebarAuto === String(values.autoCollapse) && rendered;

  const visible = Array.from(sidebar.querySelectorAll<HTMLElement>(SIDEBAR_PROJECTION.page), (element) => element.dataset.sidebarPage ?? "");
  const order = sameSidebarItems(visible, visiblePages(values));
  const hidden = values.order.every((page) => visible.includes(page) !== values.hidden.includes(page));

  const pinned = Array.from(sidebar.querySelectorAll<HTMLElement>(SIDEBAR_PROJECTION.favorite), (element) => element.dataset.sidebarFavorite ?? "");
  const favorites = sameSidebarItems(pinned, values.favorites);

  return { width, placement, mode, autoCollapse, order, hidden, favorites };
}

export function observeSidebar(root: HTMLElement, observe: () => void): () => void {
  const shell = root.querySelector<HTMLElement>(SIDEBAR_PROJECTION.shell);
  const sidebar = root.querySelector<HTMLElement>(SIDEBAR_PROJECTION.selector);
  let frame: number | undefined;

  function schedule() {
    if (frame !== undefined) return;

    frame = window.requestAnimationFrame(() => {
      frame = undefined;
      observe();
    });
  }

  const observer = new ResizeObserver(schedule);
  if (sidebar) observer.observe(sidebar);
  if (shell) observer.observe(shell);
  const attributes = new MutationObserver(schedule);
  if (sidebar) attributes.observe(sidebar, {
    subtree: true,
    attributes: true,
    attributeFilter: [SIDEBAR_PROJECTION.expandedAttribute]
  });

  const logo = sidebar?.querySelector(SIDEBAR_PROJECTION.logo);
  if (logo) attributes.observe(logo, { childList: true });

  function enter() {
    if (sidebar) projectAttribute(sidebar, "data-sidebar-pointer", "true");
    schedule();
  }

  function leave() {
    if (sidebar) projectAttribute(sidebar, "data-sidebar-pointer", "false");
    schedule();
  }

  sidebar?.addEventListener("pointerenter", enter);
  sidebar?.addEventListener("pointerleave", leave);
  sidebar?.addEventListener("pointercancel", leave);
  window.addEventListener("blur", leave);
  window.addEventListener("focusin", schedule);
  window.addEventListener("focusout", schedule);
  window.addEventListener("resize", schedule);
  root.addEventListener("transitionend", schedule);
  root.addEventListener("transitioncancel", schedule);
  observe();

  return () => {
    if (frame !== undefined) window.cancelAnimationFrame(frame);
    observer.disconnect();
    attributes.disconnect();
    sidebar?.removeEventListener("pointerenter", enter);
    sidebar?.removeEventListener("pointerleave", leave);
    sidebar?.removeEventListener("pointercancel", leave);
    window.removeEventListener("blur", leave);
    window.removeEventListener("focusin", schedule);
    window.removeEventListener("focusout", schedule);
    window.removeEventListener("resize", schedule);
    root.removeEventListener("transitionend", schedule);
    root.removeEventListener("transitioncancel", schedule);
  };
}
