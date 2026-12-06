/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { UI_TARGETS, settingsCategoryTarget } from "../../config/ui/navigation/navigation";
import { ApplicationIcon } from "../components/icons/editor";
import { DebugSettings } from "../components/settings/debug-settings";
import { GeneralSettings } from "./settings/general";
import { WindowSettings } from "./settings/window";
import { SidebarSettings } from "./settings/interface/sidebar";
import { PresentationSettings } from "./settings/interface/presentation";
import { InterfaceSettings } from "./settings/interface/interface";
import { ThemeSettings } from "./settings/theme/theme";
import { SplashSettings } from "./settings/splash/splash";
import { UpdateSettings } from "./settings/updates/updates";
import { StorageSettings } from "./settings/storage";
import type { SettingsProps } from "../client/settings/settings-types";

function CategoryContent(props: SettingsProps) {
  switch (props.category) {
    case "general": return <GeneralSettings {...props} />;
    case "window": return <WindowSettings {...props} />;
    case "interface": return <><InterfaceSettings {...props} /><SidebarSettings {...props} /><PresentationSettings {...props} /></>;
    case "theme": return <ThemeSettings {...props} />;
    case "application-icon": return <ApplicationIcon icon={props.icon} preview={props.iconPreview} text={props.text} change={props.changeIcon} busy={props.busy} />;
    case "splash": return <SplashSettings {...props} />;
    case "updates": return <UpdateSettings {...props} />;
    case "storage": return <StorageSettings {...props} />;
    case "debug": return <DebugSettings {...props} />;
    default: return (<div className="settings-section"><p role="status">{props.text({ id: "ui.settings.category.empty" })}</p></div>);
  }
}

export function Settings(props: SettingsProps) {
  return (<section id={UI_TARGETS.settings} tabIndex={-1} className="tab-panel application-panel" data-panel="settings">
    <div key={props.category} id={settingsCategoryTarget(props.category)} tabIndex={-1} className="settings-form">
      <CategoryContent {...props} />
    </div>
  </section>);
}
