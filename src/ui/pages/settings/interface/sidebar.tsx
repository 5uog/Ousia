/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { memo, useLayoutEffect, useRef, useState } from "react";
import { PAGES } from "../../../../config/ui/navigation/navigation-pages";
import { FAVORITE_DESTINATIONS, isFavoriteId, isHideablePage, moveSidebarItem, sameSidebarItems } from "../../../../config/settings/interface/sidebar";
import type { SidebarField, SidebarValues } from "../../../../config/settings/interface/sidebar";
import { SIDEBAR_LOCATION, SIDEBAR_LABELS, SIDEBAR_WIDTH, isSidebarWidth, SIDEBAR_PLACEMENTS, isSidebarPlacement, SIDEBAR_MODES, isSidebarMode } from "../../../../config/settings/interface/sidebar";
import { sidebarTarget } from "../../../../config/ui/navigation/sidebar";
import { iconUrl } from "../../../../config/ui/assets";
import { APPEARANCE_SETTINGS } from "../../../../config/settings/appearance/appearance-definition";
import { ContextualHelp } from "../../../components/overlays/contextual-help";
import type { ButtonHTMLAttributes, PointerEvent, ReactNode } from "react";
import { SettingsSection } from "../../../components/settings/settings-section";
import { SettingTiming } from "../../../components/settings/setting-timing";
import type { SettingsProps } from "../../../client/settings/settings-types";

type Props = Pick<SettingsProps, "appearance" | "text" | "change" | "busy">;

function FieldLabel({ field, text }: Pick<Props, "text"> & {
  field: SidebarField
}) {
  return (<span className="contextual-help-anchor">
    <label htmlFor={sidebarTarget(field)}>{text({ id: SIDEBAR_LABELS[field] })}</label>
    <SettingTiming timing={APPEARANCE_SETTINGS.sidebar.timing} text={text} description={{ id: `ui.sidebar.${field}.help` }} />
  </span>);
}

function changeSidebar<T extends SidebarField>(props: Props, field: T, value: SidebarValues[T]) {
  props.change({
    ...props.appearance,
    sidebar: { ...props.appearance.sidebar, [field]: value }
  });
}

function SidebarAction({ label, children, showHelp = true, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  showHelp?: boolean
}) {
  const anchor = useRef<HTMLButtonElement>(null);
  return (<>
    <button {...props} ref={anchor} aria-label={label}>{children}</button>
    {showHelp && <ContextualHelp anchor={anchor} label={label} description={label} />}
  </>);
}

function WidthField(props: Props) {
  const { appearance, text, busy } = props;
  const current = appearance.sidebar.width;
  const [draft, setDraft] = useState(String(current));
  const value = draft.trim() ? Number(draft) : NaN;
  const valid = isSidebarWidth(value);
  const reset = text({ id: "ui.sidebar.width.reset" });

  function commit(width: number) {
    setDraft(String(current));
    if (busy || !isSidebarWidth(width) || width === current) return;

    changeSidebar(props, "width", width);
  }

  return (<div className="field" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) commit(value);
  }}>
    <FieldLabel field="width" text={text} />
    <div className="sidebar-width-controls">
      <select id={sidebarTarget("width")} value={SIDEBAR_WIDTH.choices.some((choice) => choice === current) ? String(current) : "custom"} disabled={busy} onChange={(event) => {
        if (event.currentTarget.value === "custom") {
          document.getElementById(sidebarTarget("width-input"))?.focus();
          return;
        }
        commit(Number(event.currentTarget.value));
      }}>
        {SIDEBAR_WIDTH.choices.map((width) => <option key={width} value={width}>{text({
          id: "ui.interface.pixels",
          params: { value: width }
        })}</option>)}
        <option value="custom">{text({ id: "ui.sidebar.width.custom" })}</option>
      </select>
      <div className="settings-control-with-undo">
        <input id={sidebarTarget("width-input")} aria-label={text({ id: "ui.sidebar.width.custom" })} type="number" min={SIDEBAR_WIDTH.minimum} step={SIDEBAR_WIDTH.step} value={draft} disabled={busy} aria-invalid={!valid} onChange={(event) => setDraft(event.currentTarget.value)} onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit(value);
          } else if (event.key === "Escape") {
            event.preventDefault();
            setDraft(String(current));
          }
        }} />
        <SidebarAction className="settings-undo" type="button" label={reset} disabled={busy || (current === SIDEBAR_WIDTH.initial && draft === String(current))} onMouseDown={(event) => event.preventDefault()} onClick={() => commit(SIDEBAR_WIDTH.initial)}><img src={iconUrl("undo")} alt="" aria-hidden="true" /></SidebarAction>
      </div>
    </div>
  </div>);
}

function PlacementField(props: Props) {
  return (<div className="field">
    <FieldLabel field="placement" text={props.text} />
    <select id={sidebarTarget("placement")} value={props.appearance.sidebar.placement} disabled={props.busy} onChange={(event) => {
      const placement = event.currentTarget.value;
      if (isSidebarPlacement(placement)) changeSidebar(props, "placement", placement);
    }}>
      {SIDEBAR_PLACEMENTS.map((placement) => <option key={placement} value={placement}>{props.text({ id: `ui.sidebar.placement.${placement}` })}</option>)}
    </select>
  </div>);
}

function ModeField(props: Props) {
  return (<div className="field">
    <FieldLabel field="mode" text={props.text} />
    <select id={sidebarTarget("mode")} value={props.appearance.sidebar.mode} disabled={props.busy} onChange={(event) => {
      const mode = event.currentTarget.value;
      if (isSidebarMode(mode)) props.change({
        ...props.appearance,
        sidebar: { ...props.appearance.sidebar, mode, autoCollapse: mode === "icons" ? false : props.appearance.sidebar.autoCollapse }
      });
    }}>
      {SIDEBAR_MODES.map((mode) => <option key={mode} value={mode}>{props.text({ id: `ui.sidebar.mode.${mode}` })}</option>)}
    </select>
  </div>);
}

function AutoCollapseField(props: Props) {
  return (<div className="field">
    <FieldLabel field="autoCollapse" text={props.text} />
    <select id={sidebarTarget("autoCollapse")} value={String(props.appearance.sidebar.mode !== "icons" && props.appearance.sidebar.autoCollapse)} disabled={props.busy || props.appearance.sidebar.mode === "icons"} onChange={(event) => changeSidebar(props, "autoCollapse", event.currentTarget.value === "true")}>
      <option value="false">{props.text({ id: "ui.disabled" })}</option>
      <option value="true">{props.text({ id: "ui.enabled" })}</option>
    </select>
  </div>);
}

type ReorderListProps<T extends string> = Pick<Props, "text" | "busy"> & {
  items: readonly T[];
  label: (item: T) => string;
  commit: (items: readonly T[]) => void;
  action: (item: T, index: number) => ReactNode;
  target?: string;
};

function ReorderList<T extends string>({ items, label, commit, action, target, busy, text }: ReorderListProps<T>) {
  const list = useRef<HTMLDivElement>(null);
  const rows = useRef(new Map<T, HTMLDivElement>());
  const drag = useRef<{
    item: T;
    pointer: number;
    offset: number;
    y: number;
    order: readonly T[]
  } | null>(null);
  const previousPositions = useRef(new Map<T, number>());
  const [source, setSource] = useState<T | null>(null);
  const [preview, setPreview] = useState<readonly T[] | null>(null);
  const displayed = preview ?? items;

  function rememberPositions() {
    previousPositions.current = new Map([...rows.current].map(([item, row]) => [item, row.getBoundingClientRect().top]));
  }

  function followPointer() {
    const active = drag.current;
    const container = list.current;
    if (!active || !container) return;

    const row = rows.current.get(active.item);
    if (!row) return;

    const origin = container.getBoundingClientRect().top + row.offsetTop;
    row.style.transform = `translateY(${active.y - active.offset - origin}px)`;
  }

  useLayoutEffect(() => {
    const positions = previousPositions.current;
    previousPositions.current = new Map();
    const moving: HTMLDivElement[] = [];

    for (const [item, row] of rows.current) {
      const previous = positions.get(item);
      if (previous === undefined || item === source) continue;

      row.style.transition = "none";
      row.style.removeProperty("transform");

      const offset = previous - row.getBoundingClientRect().top;
      row.style.transform = `translateY(${offset}px)`;
      moving.push(row);
    }

    followPointer();
    for (const row of moving) {
      row.getBoundingClientRect();
      row.style.removeProperty("transition");
      row.style.removeProperty("transform");
    }
  }, [displayed, source]);

  useLayoutEffect(() => {
    if (!busy && drag.current === null && preview !== null) {
      rememberPositions();
      setPreview(null);
    }
  }, [busy, items, preview]);

  function begin(event: PointerEvent<HTMLButtonElement>, item: T) {
    const container = list.current;
    const row = rows.current.get(item);
    if (busy || drag.current || !event.isPrimary || event.button !== 0 || !container || !row) return;

    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    container.setPointerCapture(event.pointerId);

    drag.current = { item, pointer: event.pointerId, offset: event.clientY - row.getBoundingClientRect().top, y: event.clientY, order: items };
    setSource(item);
  }

  function track(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    const container = list.current;
    if (!active || !container || event.pointerId !== active.pointer) return;

    active.y = event.clientY;
    const moving = rows.current.get(active.item);
    if (!moving) return;

    const center = active.y - active.offset + moving.offsetHeight / 2 - container.getBoundingClientRect().top;
    const origin = active.order.indexOf(active.item);
    let destination = origin;

    for (const [index, item] of active.order.entries()) {
      const row = rows.current.get(item);
      if (!row || item === active.item) continue;

      const midpoint = row.offsetTop + row.offsetHeight / 2;
      if (index < origin && center < midpoint) destination = Math.min(destination, index);
      if (index > origin && center > midpoint) destination = Math.max(destination, index);
    }

    const reordered = moveSidebarItem(active.order, active.item, destination);
    if (reordered !== active.order) {
      rememberPositions();
      active.order = reordered;
      setPreview(reordered);
    }
    followPointer();
  }

  function finish(event: PointerEvent<HTMLDivElement>, accepted: boolean) {
    const active = drag.current;
    if (!active || event.pointerId !== active.pointer) return;

    rememberPositions();
    drag.current = null;
    setSource(null);

    if (list.current?.hasPointerCapture(event.pointerId)) list.current.releasePointerCapture(event.pointerId);

    const bounds = event.currentTarget.getBoundingClientRect();
    const inside = event.clientX >= bounds.left && event.clientX <= bounds.right && event.clientY >= bounds.top && event.clientY <= bounds.bottom;

    if (accepted && inside && !busy && !sameSidebarItems(items, active.order)) {
      commit(active.order);
    } else {
      setPreview(null);
    }
  }

  function move(item: T, position: number) {
    if (busy || drag.current) return;

    const reordered = moveSidebarItem(items, item, position);
    if (reordered !== items) {
      rememberPositions();
      commit(reordered);
    }
  }

  return (<div ref={list} className="sidebar-reorder-list" role="list" onPointerMove={track} onPointerUp={(event) => finish(event, true)} onPointerCancel={(event) => finish(event, false)} onLostPointerCapture={(event) => finish(event, false)} onKeyDown={(event) => {
    const active = drag.current;
    if (event.key !== "Escape" || !active) return;

    event.preventDefault();
    rememberPositions();
    drag.current = null;
    setSource(null);
    setPreview(null);

    if (list.current?.hasPointerCapture(active.pointer)) list.current.releasePointerCapture(active.pointer);
  }}>
    {displayed.map((item, index) => {
      const name = label(item);
      const handle = text({
        id: "ui.sidebar.reorder.item",
        params: { value: name }
      });
      return (<div key={item} ref={(row) => {
        if (row) rows.current.set(item, row);
        else rows.current.delete(item);
      }} role="listitem" className="sidebar-reorder-row" data-drag-source={source === item}>
        <SidebarAction id={index === 0 ? target : undefined} className="sidebar-drag-handle" type="button" label={handle} showHelp={source === null} disabled={busy} onPointerDown={(event) => begin(event, item)} onKeyDown={(event) => {
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;

          event.preventDefault();
          move(item, index + (event.key === "ArrowUp" ? -1 : 1));
        }}><img className="sidebar-drag-grip" src={iconUrl("dragHandle")} alt="" aria-hidden="true" draggable={false} /><span className="sidebar-reorder-name">{name}</span></SidebarAction>
        {action(item, index)}
      </div>);
    })}
  </div>);
}

function OrderField(props: Props) {
  const { appearance, text, busy } = props;
  const { order, hidden } = appearance.sidebar;
  const firstHideable = order.find(isHideablePage);
  const pageLabel = (page: (typeof order)[number]) => text({ id: PAGES.find(({ id }) => id === page)!.label });

  return (<div className="field">
    <FieldLabel field="order" text={text} />
    <ReorderList items={order} target={sidebarTarget("order")} label={pageLabel} text={text} busy={busy} commit={(value) => changeSidebar(props, "order", value)} action={(page) => isHideablePage(page) ? (<SidebarAction id={page === firstHideable ? sidebarTarget("hidden") : undefined} className="setting-switch sidebar-row-switch" type="button" role="switch" label={text({
      id: "ui.sidebar.hidden.item",
      params: { value: pageLabel(page) }
    })} aria-checked={hidden.includes(page)} disabled={busy} onClick={() => changeSidebar(props, "hidden", hidden.includes(page) ? hidden.filter((item) => item !== page) : [...hidden, page])}>
      <span className="setting-switch-track" aria-hidden="true" />
    </SidebarAction>) : null} />
  </div>);
}

function FavoritesField(props: Props) {
  const { appearance, text, busy } = props;
  const favorites = appearance.sidebar.favorites;
  const [candidate, setCandidate] = useState("");
  const available = FAVORITE_DESTINATIONS.filter(({ id }) => !favorites.includes(id));
  const valid = isFavoriteId(candidate) && available.some(({ id }) => id === candidate);

  return (<div className="field">
    <FieldLabel field="favorites" text={text} />
    <div className="field-action-row">
      <select id={sidebarTarget("favorites")} value={valid ? candidate : ""} disabled={busy || available.length === 0} onChange={(event) => setCandidate(event.currentTarget.value)}>
        <option value="">{text({ id: "ui.sidebar.favorites.select" })}</option>
        {available.map(({ id, label }) => <option key={id} value={id}>{text({ id: label })}</option>)}
      </select>
      <button className="quiet-button" type="button" disabled={busy || !valid} onClick={() => {
        if (!isFavoriteId(candidate) || favorites.includes(candidate)) return;

        changeSidebar(props, "favorites", [...favorites, candidate]);
        setCandidate("");
      }}>{text({ id: "ui.sidebar.favorites.add" })}</button>
    </div>
    <ReorderList items={favorites} label={(id) => text({ id: FAVORITE_DESTINATIONS.find((item) => item.id === id)!.label })} text={text} busy={busy} commit={(value) => changeSidebar(props, "favorites", value)} action={(id) => {
      const destination = FAVORITE_DESTINATIONS.find((item) => item.id === id)!;
      const remove = text({
        id: "ui.sidebar.favorites.removeItem",
        params: { value: text({ id: destination.label }) }
      });
      return (<SidebarAction className="settings-undo" type="button" label={remove} disabled={busy} onClick={() => changeSidebar(props, "favorites", favorites.filter((item) => item !== id))}><img src={iconUrl("clear")} alt="" aria-hidden="true" /></SidebarAction>);
    }} />
  </div>);
}

export const SidebarSettings = memo(function SidebarSettings(props: Props) {
  return (<SettingsSection {...SIDEBAR_LOCATION} text={props.text}>
    <div className="settings-paired-fields settings-paired-fields--sidebar">
      <div className="sidebar-settings-column">
        <WidthField key={props.appearance.sidebar.width} {...props} />
        <PlacementField {...props} />
        <div className="settings-framed-column sidebar-presentation-fields">
          <ModeField {...props} />
          <AutoCollapseField {...props} />
        </div>
      </div>
      <div className="sidebar-settings-column">
        <OrderField {...props} />
        <FavoritesField {...props} />
      </div>
    </div>
  </SettingsSection>);
});
