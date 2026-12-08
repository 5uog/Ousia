/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { memo } from "react";
import { UI_TARGETS } from "../../../config/ui/navigation/navigation";
import { ContextualHelp } from "../../components/overlays/contextual-help";
import { SettingsSection } from "../../components/settings/settings-section";
import type { SettingsProps } from "../../client/settings/settings-types";

function FileStorageSettings({ text, busy, storage }: Pick<SettingsProps, "text" | "busy" | "storage">) {
  const { root, loading, changing, relocate } = storage;

  return (<SettingsSection category="storage" section="filesystem" text={text}>
    <div className="settings-section-title">
      <h3 className="contextual-help-anchor">{text({ id: "ui.storage.location" })}<ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: "ui.storage.preserve" })} /></h3>
    </div>
    <div className="field">
      <div className="field-action-row">
        <input type="text" readOnly aria-label={text({ id: "ui.storage.location" })} value={root ?? (loading ? text({ id: "ui.loading" }) : "")} />
        <button id={UI_TARGETS.storage} className="quiet-button" type="button" disabled={busy || changing || root === null} onClick={() => void relocate()}>{text({ id: "ui.storage.relocate" })}</button>
      </div>
    </div>
  </SettingsSection>);
}

export const StorageSettings = memo(function StorageSettings({ text, busy, storage, maintenance }: Pick<SettingsProps, "text" | "busy" | "storage" | "maintenance">) {
  return (<>
    <FileStorageSettings text={text} busy={busy} storage={storage} />
    <SettingsSection category="storage" section="cache" text={text}>
      <button className="quiet-button" type="button" disabled={busy} onClick={() => void maintenance.clearCache()}>{text({ id: "ui.debug.cache" })}</button>
    </SettingsSection>
  </>);
});
