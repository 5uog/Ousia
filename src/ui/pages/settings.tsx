/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SoundSettings } from "./settings/notifications/sound";
import { BadgeSettings } from "./settings/notifications/badge";
import { DesktopNotificationSettings } from "./settings/notifications/desktop";
import { RegionalSettings } from "./settings/regional/regional";
import { SearchSettings } from "./settings/operation/search";
import { OperationSettings } from "./settings/operation/shortcuts";
import { memo, useLayoutEffect, useRef } from "react";
import { SETTINGS_CATEGORIES } from "../../config/ui/navigation/settings-categories";
import type { SettingsCategory } from "../../config/ui/navigation/settings-categories";
import { observeNavigationSelection } from "../client/navigation/sidebar/selection-indicator";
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

function CategoryContent(props: SettingsProps & {
  category: SettingsCategory
}) {
  const { appearance, text, change, busy } = props;
  const controls = { appearance, text, change, busy };
  const desktopControls = { desktopSettings: props.desktopSettings, changeDesktop: props.changeDesktop };

  switch (props.category) {
    case "general": return <GeneralSettings {...controls} {...desktopControls} restart={props.restart} />;
    case "window": return <WindowSettings {...controls} {...desktopControls} displays={props.displays} />;
    case "interface": return <><InterfaceSettings {...controls} localFonts={props.localFonts} /><SidebarSettings {...controls} /><PresentationSettings {...controls} {...desktopControls} /></>;
    case "theme": return <ThemeSettings {...controls} transferTheme={props.transferTheme} changePreset={props.changePreset} changeBackground={props.changeBackground} backgroundPreview={props.backgroundPreview} previewTheme={props.previewTheme} themeDefaults={props.themeDefaults} />;
    case "application-icon": return <ApplicationIcon icon={props.icon} preview={props.iconPreview} text={text} change={props.changeIcon} busy={busy} />;
    case "splash": return <SplashSettings {...controls} icon={props.icon} iconPreview={props.iconPreview} changeSplashImage={props.changeSplashImage} />;
    case "operation": return <><OperationSettings globalShortcut={props.globalShortcut} changeGlobalShortcut={props.changeGlobalShortcut} shortcuts={props.shortcuts} changeShortcut={props.changeShortcut} text={text} busy={busy} /><SearchSettings changeSearchHistory={props.changeSearchHistory} search={props.search} changeSearch={props.changeSearch} text={text} busy={busy} /></>;
    case "notifications": return <><DesktopNotificationSettings notifications={props.notifications} changeNotifications={props.changeNotifications} text={text} busy={busy} /><SoundSettings sound={props.sound} changeSound={props.changeSound} text={text} busy={busy} /><BadgeSettings badge={props.badge} changeBadge={props.changeBadge} text={text} busy={busy} /></>;
    case "regional": return <RegionalSettings regional={props.regional} changeRegional={props.changeRegional} text={text} busy={busy} />;
    case "updates": return <UpdateSettings version={props.version} updates={props.updates} busy={busy} text={text} />;
    case "storage": return <StorageSettings storage={props.storage} maintenance={props.maintenance} busy={busy} text={text} />;
    case "debug": return <DebugSettings maintenance={props.maintenance} debugOutline={props.debugOutline} debugGrid={props.debugGrid} toggleOutline={props.toggleOutline} toggleGrid={props.toggleGrid} text={text} busy={busy} />;
    default: return (<div className="settings-section"><p role="status">{text({ id: "ui.settings.category.empty" })}</p></div>);
  }
}

export const Settings = memo(function Settings(props: SettingsProps) {
  const contents = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (!contents.current) return;

    return observeNavigationSelection(contents.current);
  }, []);

  return (<section id={UI_TARGETS.settings} tabIndex={-1} className="tab-panel application-panel settings-layout" data-panel="settings">
    <aside className="settings-contents nav-list">
      <nav className="nav-items" ref={contents} aria-label={props.text({ id: "ui.settings.category.select" })}>
        {SETTINGS_CATEGORIES.map(({ id, label }) => (<button key={id} className={`nav-link${props.category === id ? " active" : ""}`} type="button" aria-current={props.category === id ? "location" : undefined} onClick={() => props.navigateCategory(id)}>{props.text({ id: label })}</button>))}
      </nav>
    </aside>
    <div className="settings-form settings-categories">
      {SETTINGS_CATEGORIES.map(({ id, label }) => (<section key={id} className="settings-form" aria-labelledby={settingsCategoryTarget(id)}>
        <h2 id={settingsCategoryTarget(id)} tabIndex={-1} className="settings-category-heading">{props.text({ id: label })}</h2>
        <CategoryContent {...props} category={id} />
      </section>))}
    </div>
  </section>);
});
