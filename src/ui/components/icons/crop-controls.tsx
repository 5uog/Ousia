/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ICON_CROP } from "../../../config/settings/image/application-icon";
import type { Crop } from "../../../config/settings/image/application-icon";
import { INITIAL_CROP } from "../../../config/settings/image/icon-crop";
import { iconUrl } from "../../../config/ui/assets";
import type { Message } from "../../../config/shared/messages/types";
import { TooltipTarget } from "../overlays/contextual-help";

type Props = {
  crop: Readonly<Crop>;
  disabled: boolean;
  adjust: (value: Partial<Crop>) => void;
  text: (message: Message) => string;
  zoomId: string;
  rotationId: string
};

export function ImageCropControls({ crop, disabled, adjust, text, zoomId, rotationId }: Props) {
  return (<>
    <div className="field">
      <label htmlFor={zoomId}>{text({ id: "ui.icon.zoom" })}</label>
      <div className="settings-control-with-undo">
        <input id={zoomId} type="range" min={ICON_CROP.zoomMin} max={ICON_CROP.zoomMax} step={ICON_CROP.zoomStep} value={crop.zoom} disabled={disabled} onChange={(event) => adjust({ zoom: event.currentTarget.valueAsNumber })} />
        <TooltipTarget description={text({ id: "ui.icon.reset_zoom" })}><button className="settings-undo" type="button" aria-label={text({ id: "ui.icon.reset_zoom" })} disabled={disabled || crop.zoom === INITIAL_CROP.zoom} onClick={() => adjust({ zoom: INITIAL_CROP.zoom })}><img src={iconUrl("undo")} alt="" aria-hidden="true" /></button></TooltipTarget>
      </div>
    </div>
    <div className="field">
      <label htmlFor={rotationId}>{text({ id: "ui.icon.rotation" })}</label>
      <div className="settings-control-with-undo">
        <input id={rotationId} type="range" min={ICON_CROP.rotationMin} max={ICON_CROP.rotationMax} step={ICON_CROP.rotationStep} value={crop.rotation} disabled={disabled} onChange={(event) => adjust({ rotation: event.currentTarget.valueAsNumber })} />
        <TooltipTarget description={text({ id: "ui.icon.reset_rotation" })}><button className="settings-undo" type="button" aria-label={text({ id: "ui.icon.reset_rotation" })} disabled={disabled || crop.rotation === INITIAL_CROP.rotation} onClick={() => adjust({ rotation: INITIAL_CROP.rotation })}><img src={iconUrl("undo")} alt="" aria-hidden="true" /></button></TooltipTarget>
      </div>
    </div>
  </>);
}
