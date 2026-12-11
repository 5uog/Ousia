/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { cloneElement, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement, Ref, RefObject } from "react";
import { createPortal } from "react-dom";
import { PresentationContext } from "../../client/interface/projection-context";
import { iconUrl } from "../../../config/ui/assets";
import { HELP_LAYOUT } from "../../../config/ui/overlays/help";
import { observeHelp } from "../../client/overlays/help-placement";
import { TOOLTIP_DELAY } from "../../../config/settings/interface/presentation";

type HelpProps = {
  label: string;
  description: string;
  anchor?: RefObject<HTMLElement | null>;
  required?: boolean
};

export function TooltipTarget({ description, children }: {
  description: string | null | undefined;
  children: ReactElement<{
    ref?: Ref<HTMLElement>;
    tabIndex?: number
  }>
}) {
  const anchor = useRef<HTMLElement>(null);
  const tabIndex = description && children.type === "span" ? children.props.tabIndex ?? 0 : children.props.tabIndex;
  const target = cloneElement(children, tabIndex === undefined ? { ref: anchor } : { ref: anchor, tabIndex });

  return (<>{target}{description && <ContextualHelp anchor={anchor} label={description} description={description} />}</>);
}

export function ContextualHelp(props: HelpProps) {
  const preferences = useContext(PresentationContext);
  if (!props.required && (props.anchor ? !preferences.tooltips : !preferences.contextHelp)) return null;

  return <HelpPopup {...props} automatic={preferences.tooltips || props.required === true} delay={preferences.tooltipDelay} />;
}

function HelpPopup({ label, description, anchor, automatic, delay }: HelpProps & {
  automatic: boolean;
  delay: number
}) {
  const id = useId();
  const internalTrigger = useRef<HTMLButtonElement>(null);
  const trigger = anchor ?? internalTrigger;
  const popup = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const shown = useRef(false);

  function close() {
    window.clearTimeout(timer.current);
    shown.current = false;
    setOpen(false);
  }

  function showImmediately() {
    window.clearTimeout(timer.current);
    window.dispatchEvent(new CustomEvent(HELP_LAYOUT.event, { detail: id }));

    shown.current = true;
    setOpen(true);
  }

  function show() {
    window.clearTimeout(timer.current);
    window.dispatchEvent(new CustomEvent(HELP_LAYOUT.event, { detail: id }));
    if (delay === TOOLTIP_DELAY.minimum) showImmediately();
    else timer.current = window.setTimeout(showImmediately, delay);
  }

  function leave() {
    if (document.activeElement === trigger.current) return;

    window.clearTimeout(timer.current);
    if (shown.current) timer.current = window.setTimeout(close, HELP_LAYOUT.dismissMs);
    else close();
  }

  useLayoutEffect(() => {
    close();
    return () => window.clearTimeout(timer.current);
  }, [automatic, delay]);

  useEffect(() => {
    function other(event: Event) {
      if ((event as CustomEvent<string>).detail !== id) close();
    }

    function cancel(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }

    window.addEventListener(HELP_LAYOUT.event, other);
    window.addEventListener("keydown", cancel);
    window.addEventListener("blur", close);

    return () => {
      window.removeEventListener(HELP_LAYOUT.event, other);
      window.removeEventListener("keydown", cancel);
      window.removeEventListener("blur", close);
      window.clearTimeout(timer.current);
    };
  }, [id]);

  useEffect(() => {
    const element = anchor?.current;
    if (!element) return;
    if (!automatic) return;

    element.addEventListener("mouseenter", show);
    element.addEventListener("mouseleave", leave);
    element.addEventListener("focus", show);
    element.addEventListener("blur", close);
    element.addEventListener("click", close);

    return () => {
      element.removeEventListener("mouseenter", show);
      element.removeEventListener("mouseleave", leave);
      element.removeEventListener("focus", show);
      element.removeEventListener("blur", close);
      element.removeEventListener("click", close);
    };
  }, [anchor, id, automatic, delay]);

  useLayoutEffect(() => {
    if (!open || !anchor?.current) return;

    const element = anchor.current;
    const previous = element.getAttribute("aria-describedby");
    element.setAttribute("aria-describedby", previous ? `${previous} ${id}` : id);
    return () => {
      if (previous === null) element.removeAttribute("aria-describedby");
      else element.setAttribute("aria-describedby", previous);
    };
  }, [anchor, id, open]);

  useLayoutEffect(() => {
    if (!open) return;

    const anchor = trigger.current;
    const element = popup.current;
    if (!anchor || !element) return;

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
      if (event.target instanceof Node && !trigger.current?.contains(event.target) && !popup.current?.contains(event.target)) close();
    }

    const observation = observeHelp(anchor, element, close);
    if (!observation.visible) {
      observation.disconnect();
      return;
    }

    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", outside);

    return () => {
      observation.disconnect();
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", outside);
    };
  }, [open, description]);

  return (<>
    {!anchor && (<button ref={internalTrigger} className="contextual-help-trigger" type="button" aria-label={label} aria-describedby={open ? id : undefined} aria-expanded={open} onMouseEnter={automatic ? show : undefined} onMouseLeave={leave} onFocus={automatic ? show : undefined} onBlur={close} onClick={(event) => {
      event.preventDefault();
      event.stopPropagation();
      showImmediately();
    }}>
      <img className="contextual-help-icon" src={iconUrl("info")} alt="" aria-hidden="true" />
    </button>)}
    {open && createPortal(<div className="contextual-help-overlay">
      <div ref={popup} id={id} className="contextual-help-tooltip" role="tooltip" onMouseEnter={() => window.clearTimeout(timer.current)} onMouseLeave={leave}>
        {description}
      </div>
    </div>, document.body)}
  </>);
}
