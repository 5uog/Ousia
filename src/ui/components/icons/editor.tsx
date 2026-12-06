/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */
import { ICON_CHOICES, ICON_CROP } from "../../../config/settings/application-icon";
import type { ApplicationIconState, IconCommand } from "../../../config/settings/application-icon";
import { iconUrl, LOGO_URL } from "../../../config/ui/assets";
import { UI_TARGETS } from "../../../config/ui/navigation";
import type { Message } from "../../../config/shared/messages/types";
import { INITIAL_CROP } from "../../../config/settings/icon-crop";
import type { IconAsset } from "../../client/icons/preview";
import { SettingsSection } from "../settings-section";
import { ContextualHelp, TooltipTarget } from "../contextual-help";
import { useIconEditor } from "../../client/icons/editor";

type Props = {
  icon: ApplicationIconState;
  preview: IconAsset | null;
  text: (message: Message) => string;
  change: (command: IconCommand) => Promise<void>;
  busy: boolean
};

export function ApplicationIcon({ icon, preview, text, change, busy }: Props) {
  const { input, canvas, editor, controls, source, crop, disabled, registered, fileName, frameCount, frameNumber, canSelectFrame, sidebarAnimated, load, selectFrame, adjust, beginDrag, move, finish, apply, save, toggleSidebar } = useIconEditor(preview, change, busy);

  return (<>
    <SettingsSection category="application-icon" section="selection" text={text}>
      <div className="application-icon-choices">
        {ICON_CHOICES.map((choice) => {
          const image = choice === "default" ? LOGO_URL : preview?.url;
          const label = text({ id: choice === "default" ? "ui.icon.default" : "ui.icon.custom" });

          return (<div key={choice} className="application-icon-choice-slot" data-custom={choice === "custom"}>
            <button id={choice === "default" ? UI_TARGETS.applicationIcon : undefined} type="button" className="application-icon-choice" aria-pressed={icon.selection === choice} disabled={disabled || (choice === "custom" && icon.customRevision === 0)} onClick={() => void apply({ action: "select", selection: choice })}>
              <span className="application-icon-preview">{image ? (<img src={image} alt="" />) : (<span>{text({ id: "ui.icon.empty" })}</span>)}</span>
              <strong>{label}</strong>
            </button>
            {choice === "custom" && (<button className="quiet-button application-icon-pick" type="button" aria-label={text({ id: "ui.icon.pick_image" })} disabled={disabled} onClick={() => input.current?.click()}>{text({ id: "ui.icon.pick" })}</button>)}
          </div>);
        })}
      </div>
    </SettingsSection>
    <section className="settings-section" aria-labelledby={UI_TARGETS.applicationIconLabel}>
      <div className="settings-section-title">
        <h3 id={UI_TARGETS.applicationIconLabel} className="contextual-help-anchor">{text({ id: "ui.settings.section.application-icon.editor" })}<ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: "ui.icon.drag" })} /></h3>
      </div>
      <div className="application-icon-settings">
        <div ref={editor} className="application-icon-editor">
          <div className="application-icon-crop-stage" data-empty={!source}>
            <canvas ref={canvas} width={ICON_CROP.size} height={ICON_CROP.size} aria-label={text({ id: "ui.icon.crop_preview" })} onPointerDown={beginDrag} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} />
            {!source && (<button className="application-icon-crop-empty" type="button" disabled={disabled} onClick={() => input.current?.click()}>{text({ id: "ui.icon.pick_image" })}</button>)}
            {source && (<small className="application-icon-crop-hint">{text({ id: "ui.icon.drag" })}</small>)}
          </div>
          <div ref={controls} className="application-icon-controls">
            <input ref={input} type="file" accept="image/*" hidden disabled={disabled} onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";

              if (file) void load(file);
            }} />
            <div className="application-icon-file-row">
              <TooltipTarget description={fileName}><span className="application-icon-file-name" aria-live="polite">{fileName ?? text({ id: "ui.icon.no_image" })}</span></TooltipTarget>
            </div>
            <div className="field">
              <label htmlFor={UI_TARGETS.iconZoom}>{text({ id: "ui.icon.zoom" })}</label>
              <div className="settings-control-with-undo">
                <input id={UI_TARGETS.iconZoom} type="range" min={ICON_CROP.zoomMin} max={ICON_CROP.zoomMax} step={ICON_CROP.zoomStep} value={crop.zoom} disabled={disabled || !source} onChange={(event) => adjust({ zoom: event.currentTarget.valueAsNumber })} />
                <TooltipTarget description={text({ id: "ui.icon.reset_zoom" })}><button className="settings-undo" type="button" aria-label={text({ id: "ui.icon.reset_zoom" })} disabled={disabled || !source || crop.zoom === INITIAL_CROP.zoom} onClick={() => adjust({ zoom: INITIAL_CROP.zoom })}><img src={iconUrl("undo")} alt="" aria-hidden="true" /></button></TooltipTarget>
              </div>
            </div>
            <div className="field">
              <label htmlFor={UI_TARGETS.iconRotation}>{text({ id: "ui.icon.rotation" })}</label>
              <div className="settings-control-with-undo">
                <input id={UI_TARGETS.iconRotation} type="range" min={ICON_CROP.rotationMin} max={ICON_CROP.rotationMax} step={ICON_CROP.rotationStep} value={crop.rotation} disabled={disabled || !source} onChange={(event) => adjust({ rotation: event.currentTarget.valueAsNumber })} />
                <TooltipTarget description={text({ id: "ui.icon.reset_rotation" })}><button className="settings-undo" type="button" aria-label={text({ id: "ui.icon.reset_rotation" })} disabled={disabled || !source || crop.rotation === INITIAL_CROP.rotation} onClick={() => adjust({ rotation: INITIAL_CROP.rotation })}><img src={iconUrl("undo")} alt="" aria-hidden="true" /></button></TooltipTarget>
              </div>
            </div>
            <div className="settings-actions application-icon-actions">
              <button className="quiet-button" type="button" disabled={disabled || !source} onClick={() => void save()}>{text({ id: "ui.icon.save" })}</button>
            </div>
          </div>
        </div>
      </div>
    </section>
    <SettingsSection category="application-icon" section="gif" text={text} titleAction={!source && registered ? (<button className="quiet-button application-icon-edit" type="button" disabled={disabled} onClick={() => void load(registered.file, registered)}>{text({ id: "ui.icon.edit_gif" })}</button>) : undefined}>
      <div className="settings-category-fields">
        <label className="field">
          <span>{text({
            id: "ui.icon.gif_frame",
            params: { frame: frameNumber, count: frameCount }
          })}</span>
          <input key={frameNumber} type="number" min={1} max={Math.max(1, frameCount)} step={1} defaultValue={frameNumber || ""} disabled={disabled || !canSelectFrame} onBlur={(event) => {
            const frame = event.currentTarget.valueAsNumber;
            event.currentTarget.value = frameNumber ? String(frameNumber) : "";

            void selectFrame(frame - 1);
          }} onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }} />
        </label>
        <div className="field">
          <span id={UI_TARGETS.animateIconLabel}>{text({ id: "ui.icon.animate_sidebar" })}</span>
          <button className="setting-switch" type="button" role="switch" aria-checked={sidebarAnimated} aria-labelledby={UI_TARGETS.animateIconLabel} disabled={disabled || !canSelectFrame} onClick={toggleSidebar}>
            <span className="setting-switch-track" aria-hidden="true" />
            <span>{text({ id: sidebarAnimated ? "ui.enabled" : "ui.disabled" })}</span>
          </button>
        </div>
      </div>
    </SettingsSection>
  </>);
}
