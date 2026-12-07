/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useId, useLayoutEffect, useRef, useState } from "react";
import { ContextualHelp } from "../overlays/contextual-help";
import { createPortal } from "react-dom";
import type { KeyboardEvent } from "react";
import { iconUrl } from "../../../config/ui/assets";
import { SETTINGS_CATEGORIES } from "../../../config/ui/navigation/settings-categories";
import type { SettingsCategory } from "../../../config/ui/navigation/settings-categories";
import { SETTINGS_MENU_EDGE_TOLERANCE, settingsMenuPlacement } from "../../../config/ui/navigation/settings-menu";
import { POPUP_LAYOUT } from "../../../config/ui/presentation/popup";
import type { Message } from "../../../config/shared/messages/types";

type Props = {
  category: SettingsCategory;
  compact: boolean;
  label: string;
  selected: boolean;
  navigate: () => void;
  text: (message: Message) => string;
  select: (category: SettingsCategory) => void
};

export function SettingsOverflow({ category, compact, label: pageLabel, selected, navigate, text, select }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const pageTrigger = useRef<HTMLButtonElement>(null);
  const activeTrigger = useRef<HTMLButtonElement | null>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const label = text({ id: "ui.settings.category.select" });

  function close(restoreFocus: boolean) {
    setOpen(false);
    if (restoreFocus) (compact ? pageTrigger.current : trigger.current)?.focus({ preventScroll: true });
  }

  function focusItem(item: HTMLButtonElement | undefined) {
    if (!item) return;

    item.focus({ preventScroll: true });
    item.scrollIntoView({ block: "nearest" });
  }

  useLayoutEffect(() => {
    if (!open) return;

    const anchor = activeTrigger.current;
    const element = popup.current;
    if (!anchor || !element) return;

    function position() {
      if (!anchor || !element) return false;

      const viewport = { width: window.innerWidth, height: window.innerHeight };
      element.style.maxWidth = `${Math.max(0, viewport.width - POPUP_LAYOUT.margin * 2)}px`;
      const item = element.firstElementChild;
      if (item) {
        const bounds = element.getBoundingClientRect();
        const row = item.getBoundingClientRect();
        const style = getComputedStyle(element);
        const scale = bounds.width / Number.parseFloat(style.width);
        const difference = (row.left - bounds.left) - (bounds.right - row.right);
        if (Number.isFinite(scale) && scale > 0 && Math.abs(difference / scale) > SETTINGS_MENU_EDGE_TOLERANCE) {
          const padding = Number.parseFloat(style.paddingInlineEnd);
          element.style.paddingInlineEnd = `${Math.max(0, padding + difference / scale)}px`;
        }
      }

      const bounds = element.getBoundingClientRect();
      const placement = settingsMenuPlacement(anchor.getBoundingClientRect(), viewport, { width: bounds.width, height: element.scrollHeight + element.offsetHeight - element.clientHeight });

      if (!placement) {
        close(false);
        return false;
      }

      element.style.left = `${placement.left}px`;
      element.style.top = `${placement.top}px`;
      element.style.maxHeight = `${placement.maxHeight}px`;
      return true;
    }

    function outside(event: Event) {
      if (event.target instanceof Node && !anchor?.contains(event.target) && !element?.contains(event.target)) close(false);
    }

    function blur() {
      close(false);
    }

    if (!position()) return;

    focusItem(element.querySelector<HTMLButtonElement>('[aria-checked="true"]') ?? element.querySelector<HTMLButtonElement>("button") ?? undefined);

    const observer = new ResizeObserver(position);
    observer.observe(anchor);
    observer.observe(element);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    window.addEventListener("pointerdown", outside);
    window.addEventListener("focusin", outside);
    window.addEventListener("blur", blur);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("focusin", outside);
      window.removeEventListener("blur", blur);
    };
  }, [open]);

  function key(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key === "Tab") {
      close(true);
      return;
    }

    const items = Array.from(popup.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
    if (!items.length) return;

    const current = items.findIndex((item) => item === document.activeElement);
    let next: number;

    switch (event.key) {
      case "ArrowDown":
        next = (current + 1) % items.length;
        break;
      case "ArrowUp":
        next = current < 0 ? items.length - 1 : (current + items.length - 1) % items.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = items.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    focusItem(items[next]);
  }

  function openMenu(anchor: HTMLButtonElement) {
    activeTrigger.current = anchor;
    setOpen(true);
  }

  return (<>
    <button ref={pageTrigger} className="tab-button nav-link-action" type="button" data-tab="settings" data-sidebar-page="settings" aria-current={selected ? "page" : undefined} aria-label={pageLabel} aria-haspopup={compact ? "menu" : undefined} aria-expanded={compact ? open : undefined} aria-controls={compact && open ? id : undefined} onClick={navigate} onContextMenu={(event) => {
      if (!compact) return;

      event.preventDefault();
      openMenu(event.currentTarget);
    }} onKeyDown={(event) => {
      if (compact && (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10") || event.key === "ArrowDown")) {
        event.preventDefault();
        openMenu(event.currentTarget);
      }
    }}><img className="nav-icon" src={iconUrl("settings")} alt="" aria-hidden="true" /><span className="nav-name">{pageLabel}</span></button>
    {compact && <ContextualHelp anchor={pageTrigger} label={pageLabel} description={text({ id: "ui.sidebar.settings.menu.help" })} />}
    <button ref={trigger} className="settings-overflow" type="button" inert={compact} aria-label={label} aria-haspopup="menu" aria-expanded={compact ? undefined : open} aria-controls={!compact && open ? id : undefined} onClick={(event) => {
      if (open) close(false);
      else openMenu(event.currentTarget);
    }} onKeyDown={(event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        openMenu(event.currentTarget);
      }
    }}><img src={iconUrl("overflow")} alt="" aria-hidden="true" /></button>
    {!compact && <ContextualHelp anchor={trigger} label={label} description={label} />}
    {open && createPortal(<div ref={popup} id={id} className="settings-overflow-menu" role="menu" aria-label={label} onKeyDown={key}>
      {SETTINGS_CATEGORIES.map(({ id, label }) => (<button key={id} type="button" className="settings-overflow-item" role="menuitemradio" aria-checked={category === id} tabIndex={-1} onClick={() => {
        close(true);
        select(id);
      }}><span>{text({ id: label })}</span><span className="settings-overflow-check" aria-hidden="true" /></button>))}
    </div>, document.body)}
  </>);
}
