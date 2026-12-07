/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useContext, useLayoutEffect, useRef, useState } from "react";
import type { ButtonHTMLAttributes } from "react";
import { ContextualHelp } from "../overlays/contextual-help";
import { PresentationContext } from "../../client/presentation/presentation-context";
import type { RegisteredGif } from "../../client/icons/preview";
import { FAVORITE_DESTINATIONS, visiblePages } from "../../../config/settings/interface/sidebar";
import type { SidebarValues } from "../../../config/settings/interface/sidebar";
import { PAGES, LOG_PAGE, NAVIGATION_SELECTION } from "../../../config/ui/navigation/navigation";
import { SIDEBAR_PROJECTION } from "../../../config/ui/navigation/sidebar";
import type { NavigationIntent, Page } from "../../../config/ui/navigation/navigation";
import { iconUrl } from "../../../config/ui/assets";
import { BADGE_LIMIT } from "../../../config/ui/logs";
import type { Message } from "../../../config/shared/messages/types";
import { AnimatedLogo } from "../icons/animated-logo";
import { GlobalSearch } from "./search";
import { SettingsOverflow } from "./settings-overflow";
import type { SettingsCategory } from "../../../config/ui/navigation/settings-categories";

type Props = {
  product: string;
  preferences: SidebarValues;
  logo: string;
  animation: RegisteredGif | null;
  page: Page;
  category: SettingsCategory;
  unread: number;
  text: (message: Message) => string;
  navigate: (page: NavigationIntent, target?: string) => void;
  quit: () => void;
  quitting: boolean;
};

function NavigationButton({ label, compact, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  compact: boolean
}) {
  const anchor = useRef<HTMLButtonElement>(null);
  return (<>
    <button {...props} ref={anchor} aria-label={label}>{children}</button>
    {compact && <ContextualHelp anchor={anchor} label={label} description={label} />}
  </>);
}

export function Sidebar({ product, preferences, logo, animation, page, category, unread, text, navigate, quit, quitting }: Props) {
  const { motionEnabled, ambientMotionAllowed } = useContext(PresentationContext);
  const nav = useRef<HTMLElement>(null);
  const logoRegion = useRef<HTMLDivElement>(null);
  const [projectedCompact, setProjectedCompact] = useState(preferences.mode === "icons" || preferences.autoCollapse);
  const compact = preferences.mode === "icons" || (preferences.autoCollapse && projectedCompact);
  const [retainSearch, setRetainSearch] = useState(!compact);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const update = () => setProjectedCompact(root.dataset.sidebarCollapsed === "true");
    const observer = new MutationObserver(update);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-sidebar-collapsed"]
    });
    update();

    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const search = logoRegion.current?.querySelector<HTMLElement>(SIDEBAR_PROJECTION.search);
    if (!compact) {
      if (search) search.inert = false;
      setRetainSearch(true);
      return;
    }
    if (!search) return;

    search.inert = true;
    const transitions = search.getAnimations().filter((animation) => animation instanceof CSSTransition && animation.transitionProperty === "opacity");
    if (!motionEnabled || !transitions.length) {
      setRetainSearch(false);
      return;
    }

    let current = true;
    void Promise.allSettled(transitions.map((animation) => animation.finished)).then(() => {
      if (current) setRetainSearch(false);
    });

    return () => {
      current = false;
    };
  }, [compact, motionEnabled]);

  useLayoutEffect(() => {
    const section = nav.current;
    if (!section) return;

    function update() {
      if (!section) return;

      const selected = section.querySelector(NAVIGATION_SELECTION.selector);
      if (!selected) {
        section.removeAttribute(NAVIGATION_SELECTION.attribute);
        return;
      }

      const bounds = selected.getBoundingClientRect();
      const offset = `${bounds.top - section.getBoundingClientRect().top}px`;
      const height = `${bounds.height}px`;
      if (section.style.getPropertyValue(NAVIGATION_SELECTION.offset) !== offset) section.style.setProperty(NAVIGATION_SELECTION.offset, offset);
      if (section.style.getPropertyValue(NAVIGATION_SELECTION.height) !== height) section.style.setProperty(NAVIGATION_SELECTION.height, height);
      if (!section.hasAttribute(NAVIGATION_SELECTION.attribute)) section.setAttribute(NAVIGATION_SELECTION.attribute, "");
    }

    const observer = new ResizeObserver(update);
    observer.observe(section);

    for (const child of section.children) observer.observe(child);

    update();

    return () => observer.disconnect();
  }, [page, preferences]);

  return (<aside id="sidebar" className="sidebar">
    <nav className="sidebar-container" aria-label={text({ id: "ui.workspace" })}>
      <div className="sidebar-main">
        <div ref={logoRegion} className="nav-logo" data-search-exiting={compact}>
          {ambientMotionAllowed && animation?.playSidebar ? (<AnimatedLogo key={animation.url} animation={animation} fallback={logo} />) : (<img className="nav-logo-image" src={logo} alt="" aria-hidden="true" />)}
          {(!compact || retainSearch) && <GlobalSearch product={product} text={text} navigate={navigate} />}
        </div>
        <div className="nav-list">
          <section className="nav-items" aria-labelledby="workspaceNavTitle" ref={nav}>
            <h3 id="workspaceNavTitle" className="nav-subtitle">
              {text({ id: "ui.workspace" })}
            </h3>
            {visiblePages(preferences).map((id) => {
              const item = PAGES.find((item) => item.id === id)!;
              const selected = page === item.id;
              const settings = item.id === "settings";
              const rowClass = `nav-link${selected ? " active" : ""}`;
              const label = item.id === LOG_PAGE && unread > 0 ? text({
                id: "ui.sidebar.logs.unread",
                params: { count: unread }
              }) : text({ id: item.label });
              const button = (<NavigationButton key={item.id} compact={compact} className={`tab-button ${rowClass}`} type="button" data-tab={item.id} data-sidebar-page={item.id} aria-current={selected ? "page" : undefined} label={label} onClick={() => navigate(item.id)}>
                <span className="nav-icon-anchor"><img className="nav-icon" src={iconUrl(item.icon)} alt="" aria-hidden="true" />
                  {item.id === LOG_PAGE && unread > 0 && <span className="nav-log-dot" aria-hidden="true" />}
                </span>
                <span className="nav-name">{text({ id: item.label })}</span>
                {item.id === LOG_PAGE && unread > 0 && <span className="nav-log-badge" aria-hidden="true">{unread > BADGE_LIMIT ? `${BADGE_LIMIT}+` : unread}</span>}
              </NavigationButton>);

              if (!settings) return button;

              return (<div key={item.id} className={`${rowClass} nav-link-split`}>
                <SettingsOverflow category={category} compact={compact} label={label} selected={selected} text={text} navigate={() => navigate(item.id)} select={(category) => navigate({ page: "settings", category })} />
              </div>);
            })}
          </section>
          {preferences.favorites.length > 0 && (<section className="nav-items" aria-label={text({ id: "ui.sidebar.favorites" })}>
            <h3 className="nav-subtitle">{text({ id: "ui.sidebar.favorites" })}</h3>
            {preferences.favorites.map((id) => {
              const destination = FAVORITE_DESTINATIONS.find((item) => item.id === id)!;
              const active = typeof destination.intent === "string" ? page === destination.intent : page === "settings" && category === destination.intent.category;
              const showBadge = id === LOG_PAGE && preferences.hidden.includes(LOG_PAGE);
              const label = showBadge && unread > 0 ? text({
                id: "ui.sidebar.logs.unread",
                params: { count: unread }
              }) : text({ id: destination.label });
              return (<NavigationButton key={id} compact={compact} className={`nav-link${active ? " active" : ""}`} type="button" data-sidebar-favorite={id} data-tab={id === LOG_PAGE ? LOG_PAGE : undefined} label={label} aria-current={active ? "page" : undefined} onClick={() => navigate(destination.intent)}>
                <span className="nav-icon-anchor"><img className="nav-icon" src={iconUrl(destination.icon)} alt="" aria-hidden="true" />
                  {showBadge && unread > 0 && <span className="nav-log-dot" aria-hidden="true" />}
                </span>
                <span className="nav-name">{text({ id: destination.label })}</span>
                {showBadge && unread > 0 && <span className="nav-log-badge" aria-hidden="true">{unread > BADGE_LIMIT ? `${BADGE_LIMIT}+` : unread}</span>}
              </NavigationButton>);
            })}
          </section>)}
        </div>
      </div>
      <div className="sidebar-footer">
        <NavigationButton compact={compact} className="nav-link nav-quit" type="button" disabled={quitting} label={text({ id: "ui.quit" })} onClick={quit}>
          <span className="nav-icon nav-quit-icon" aria-hidden="true" />
          <span className="nav-name">{text({ id: "ui.quit" })}</span>
        </NavigationButton>
      </div>
    </nav>
  </aside>);
}
