/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HELP_LAYOUT } from "../../config/ui/help";

export function ContextualHelp({ label, description }: {
  label: string;
  description: string
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [open, setOpen] = useState(false);

  function close() {
    window.clearTimeout(timer.current);
    setOpen(false);
  }

  function show() {
    window.clearTimeout(timer.current);
    window.dispatchEvent(new CustomEvent(HELP_LAYOUT.event, { detail: id }));
    setOpen(true);
  }

  function leave() {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (document.activeElement !== trigger.current) close();
    }, HELP_LAYOUT.dismissMs);
  }

  useEffect(() => {
    function other(event: Event) {
      if ((event as CustomEvent<string>).detail !== id) close();
    }

    window.addEventListener(HELP_LAYOUT.event, other);

    return () => {
      window.removeEventListener(HELP_LAYOUT.event, other);
      window.clearTimeout(timer.current);
    };
  }, [id]);

  useLayoutEffect(() => {
    if (!open) return;

    function position() {
      const anchor = trigger.current;
      const element = popup.current;

      if (!anchor || !element) return;

      const rect = anchor.getBoundingClientRect();

      if (rect.bottom <= 0 || rect.top >= window.innerHeight || rect.right <= 0 || rect.left >= window.innerWidth) {
        close();
        return;
      }

      const { margin, gap, maxWidth } = HELP_LAYOUT;
      const above = rect.top - margin - gap;
      const below = window.innerHeight - rect.bottom - margin - gap;
      element.style.maxWidth = `${Math.max(1, Math.min(maxWidth, window.innerWidth - margin * 2))}px`;
      const top = below < element.scrollHeight && above > below;

      element.style.maxHeight = `${Math.max(1, top ? above : below)}px`;
      const size = element.getBoundingClientRect();
      element.style.left = `${Math.max(margin, Math.min(rect.left + (rect.width - size.width) / 2, window.innerWidth - margin - size.width))}px`;
      element.style.top = `${Math.max(margin, top ? rect.top - size.height - gap : rect.bottom + gap)}px`;
    }

    function key(event: KeyboardEvent) {
      if (event.key === "Escape") close();
      if (!popup.current || document.activeElement !== trigger.current) return;

      const offsets: Record<string, number> = { ArrowDown: HELP_LAYOUT.scrollStep, ArrowUp: -HELP_LAYOUT.scrollStep, PageDown: popup.current.clientHeight, PageUp: -popup.current.clientHeight, Home: -popup.current.scrollHeight, End: popup.current.scrollHeight };
      const offset = offsets[event.key];

      if (offset !== undefined && popup.current.scrollHeight > popup.current.clientHeight) {
        event.preventDefault();
        popup.current.scrollTop += offset;
      }
    }

    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !trigger.current?.contains(event.target) && !popup.current?.contains(event.target))
        close();
    }

    position();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", outside);

    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", outside);
    };
  }, [open, description]);

  return (<>
    <button ref={trigger} className="contextual-help-trigger" type="button" aria-label={label} aria-describedby={open ? id : undefined} aria-expanded={open} onMouseEnter={show} onMouseLeave={leave} onFocus={show} onBlur={close} onClick={(event) => {
      event.preventDefault();
      event.stopPropagation();
      show();
    }}>
      <svg viewBox="0 0 16 16" className="contextual-help-icon" aria-hidden="true">
        <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" />
        <path d="M8 7v4M8 4.5v1" stroke="currentColor" strokeLinecap="round" />
      </svg>
    </button>
    {open && createPortal(<div className="contextual-help-overlay">
      <div ref={popup} id={id} className="contextual-help-tooltip" role="tooltip" onMouseEnter={() => window.clearTimeout(timer.current)} onMouseLeave={leave}>
        {description}
      </div>
    </div>, document.body)}
  </>);
}
