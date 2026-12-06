/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useRef, useState } from "react";
import { PAGES, isPage } from "../../../config/ui/navigation-pages";
import { FAVORITE_DESTINATIONS, isFavoriteId, swapPageOrder } from "../../../config/settings/sidebar";
import type { SidebarField, SidebarValues } from "../../../config/settings/sidebar";
import { SIDEBAR_LOCATION, SIDEBAR_LABELS, SIDEBAR_WIDTH, isSidebarWidth, SIDEBAR_PLACEMENTS, isSidebarPlacement, SIDEBAR_MODES, isSidebarMode } from "../../../config/settings/sidebar";
import { sidebarTarget } from "../../../config/ui/sidebar";
import { iconUrl } from "../../../config/ui/assets";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { ContextualHelp } from "../../components/contextual-help";
import type { ButtonHTMLAttributes } from "react";
import { SettingsSection } from "../../components/settings-section";
import { SettingTiming } from "../../components/setting-timing";
import type { SettingsProps } from "../../client/settings-types";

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

function SidebarAction({ label, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
}) {
  const anchor = useRef<HTMLButtonElement>(null);
  return (<>
    <button {...props} ref={anchor} aria-label={label}>{children}</button>
    <ContextualHelp anchor={anchor} label={label} description={label} />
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
      if (isSidebarMode(mode)) changeSidebar(props, "mode", mode);
    }}>
      {SIDEBAR_MODES.map((mode) => <option key={mode} value={mode}>{props.text({ id: `ui.sidebar.mode.${mode}` })}</option>)}
    </select>
  </div>);
}

function AutoCollapseField(props: Props) {
  return (<div className="field">
    <FieldLabel field="autoCollapse" text={props.text} />
    <select id={sidebarTarget("autoCollapse")} value={String(props.appearance.sidebar.autoCollapse)} disabled={props.busy} onChange={(event) => changeSidebar(props, "autoCollapse", event.currentTarget.value === "true")}>
      <option value="false">{props.text({ id: "ui.disabled" })}</option>
      <option value="true">{props.text({ id: "ui.enabled" })}</option>
    </select>
  </div>);
}

function OrderField(props: Props) {
  const { appearance, text, busy } = props;
  const order = appearance.sidebar.order;

  return (<div className="field">
    <FieldLabel field="order" text={text} />
    {order.map((page, index) => (<select key={index} id={index === 0 ? sidebarTarget("order") : undefined} aria-label={text({
      id: "ui.sidebar.order.position",
      params: { value: index + 1 }
    })} value={page} disabled={busy} onChange={(event) => {
      const next = event.currentTarget.value;
      if (isPage(next)) changeSidebar(props, "order", swapPageOrder(order, index, next));
    }}>
      {PAGES.map(({ id, label }) => <option key={id} value={id}>{text({ id: label })}</option>)}
    </select>))}
  </div>);
}

function HiddenField(props: Props) {
  const { appearance, text, busy } = props;
  const hidden = appearance.sidebar.hidden;

  return (<div className="field">
    <FieldLabel field="hidden" text={text} />
    {PAGES.map(({ id, label }, index) => (<button key={id} id={index === 0 ? sidebarTarget("hidden") : undefined} className="setting-switch" type="button" role="switch" aria-label={text({ id: label })} aria-checked={hidden.includes(id)} disabled={busy} onClick={() => changeSidebar(props, "hidden", hidden.includes(id) ? hidden.filter((page) => page !== id) : [...hidden, id])}>
      <span className="setting-switch-track" aria-hidden="true" />
      <span>{text({ id: label })}</span>
    </button>))}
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
    <select id={sidebarTarget("favorites")} value={valid ? candidate : ""} disabled={busy || available.length === 0} onChange={(event) => setCandidate(event.currentTarget.value)}>
      <option value="">{text({ id: "ui.sidebar.favorites.select" })}</option>
      {available.map(({ id, label }) => <option key={id} value={id}>{text({ id: label })}</option>)}
    </select>
    <button className="quiet-button" type="button" disabled={busy || !valid} onClick={() => {
      if (!isFavoriteId(candidate) || favorites.includes(candidate)) return;

      changeSidebar(props, "favorites", [...favorites, candidate]);
      setCandidate("");
    }}>{text({ id: "ui.sidebar.favorites.add" })}</button>
    {favorites.map((id) => {
      const destination = FAVORITE_DESTINATIONS.find((item) => item.id === id)!;
      const label = text({ id: destination.label });
      const remove = text({
        id: "ui.sidebar.favorites.removeItem",
        params: { value: label }
      });
      return (<div key={id} className="settings-control-with-undo">
        <span>{label}</span>
        <SidebarAction className="settings-undo" type="button" label={remove} disabled={busy} onClick={() => changeSidebar(props, "favorites", favorites.filter((item) => item !== id))}><img src={iconUrl("clear")} alt="" aria-hidden="true" /></SidebarAction>
      </div>);
    })}
  </div>);
}

export function SidebarSettings(props: Props) {
  return (<SettingsSection {...SIDEBAR_LOCATION} text={props.text}>
    <div className="settings-paired-fields settings-paired-fields--sidebar">
      <div className="settings-unframed-column settings-unframed-column--two-rows">
        <WidthField key={props.appearance.sidebar.width} {...props} />
        <PlacementField {...props} />
      </div>
      <div className="settings-framed-column settings-framed-column--two-rows">
        <ModeField {...props} />
        <AutoCollapseField {...props} />
      </div>
    </div>
    <div className="settings-paired-fields sidebar-list-fields">
      <OrderField {...props} />
      <HiddenField {...props} />
      <FavoritesField {...props} />
    </div>
  </SettingsSection>);
}
