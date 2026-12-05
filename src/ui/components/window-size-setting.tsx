/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useState } from "react";
import { desktopSettingTarget } from "../../config/settings/desktop";
import { DEFAULT_WINDOW_SIZE, isDefaultWindowSize, isWindowSize } from "../../config/settings/window-geometry";
import { WINDOW } from "../../config/app/window";
import { DesktopSettingLabel } from "./desktop-setting";
import type { DesktopControlProps } from "./desktop-setting";

export function WindowSizeSetting(props: DesktopControlProps) {
  const { record } = props.desktopSettings.defaultSize;
  const size = isWindowSize(record.value) ? record.value : DEFAULT_WINDOW_SIZE;
  return <WindowSizeFields key={record.revision} {...props} width={size.width} height={size.height} />;
}

function WindowSizeFields({ width, height, text, desktopSettings, changeDesktop, busy }: DesktopControlProps & {
  width: number;
  height: number
}) {
  const [widthInput, setWidth] = useState(String(width));
  const [heightInput, setHeight] = useState(String(height));
  const value = { width: Number(widthInput), height: Number(heightInput) };
  const valid = widthInput.trim() !== "" && heightInput.trim() !== "" && isDefaultWindowSize(value);
  const target = desktopSettingTarget("defaultSize");
  const { application } = desktopSettings.defaultSize;

  return (<form className="settings-category-fields" onSubmit={(event) => {
    event.preventDefault();
    if (!busy && valid) changeDesktop("defaultSize", value);
  }}>
    <div className="field">
      <DesktopSettingLabel setting="defaultSize" desktopSettings={desktopSettings} text={text} />
      <label htmlFor={target}>{text({ id: "ui.desktop.width" })}</label>
      <input id={target} type="number" min={WINDOW.minWidth} required value={widthInput} disabled={busy} onChange={(event) => setWidth(event.target.value)} />
    </div>
    <div className="field">
      <label htmlFor={`${target}-height`}>{text({ id: "ui.desktop.height" })}</label>
      <input id={`${target}-height`} type="number" min={WINDOW.minHeight} required value={heightInput} disabled={busy} onChange={(event) => setHeight(event.target.value)} />
    </div>
    <button type="submit" className="quiet-button" disabled={busy || !valid || (width === value.width && height === value.height)}>{text({ id: "ui.desktop.apply" })}</button>
    {application.status === "failed" && (<p role="alert">{text(application.error)}</p>)}
  </form>);
}
