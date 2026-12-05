/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { Fragment, useLayoutEffect, useRef, useState } from "react";
import type { RegisteredGif } from "../client/icons/preview";
import { PAGES, LOG_PAGE } from "../../config/ui/navigation";
import { desktop, reportClientFailure } from "../client/transport";
import type { NavigationIntent, Page } from "../../config/ui/navigation";
import { iconUrl } from "../../config/ui/assets";
import { BADGE_LIMIT } from "../../config/ui/logs";
import type { Message } from "../../config/shared/messages/types";
import { AnimatedLogo } from "./icons/animated-logo";
import { GlobalSearch } from "./search";

type Props = {
  product: string;
  logo: string;
  animation: RegisteredGif | null;
  page: Page;
  unread: number;
  text: (message: Message) => string;
  navigate: (page: NavigationIntent, target?: string) => void;
  quit: () => void;
  quitting: boolean;
};

export function Sidebar({ product, logo, animation, page, unread, text, navigate, quit, quitting }: Props) {
  const nav = useRef<HTMLElement>(null);
  const menuPending = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);

  async function openMenu(button: HTMLButtonElement) {
    if (menuPending.current) return;

    menuPending.current = true;
    setMenuOpen(true);
    const bounds = button.getBoundingClientRect();
    try {
      const result = await desktop.settingsMenu({ x: bounds.left, y: bounds.bottom });
      if (!result.ok) reportClientFailure();
    } catch {
      reportClientFailure();
    } finally {
      menuPending.current = false;
      setMenuOpen(false);
    }
  }

  useLayoutEffect(() => {
    const section = nav.current;
    if (!section) return;

    function update() {
      if (!section) return;

      const selected = section.querySelector(".nav-link.active");
      if (!selected) {
        section.removeAttribute("data-selection-indicator");
        return;
      }

      const bounds = selected.getBoundingClientRect();
      section.style.setProperty("--selection-offset", `${bounds.top - section.getBoundingClientRect().top}px`);
      section.style.setProperty("--selection-height", `${bounds.height}px`);
      section.setAttribute("data-selection-indicator", "");
    }

    const observer = new ResizeObserver(update);
    observer.observe(section);

    for (const child of section.children) observer.observe(child);

    update();

    return () => observer.disconnect();
  }, [page]);

  return (<aside id="sidebar" className="sidebar">
    <nav className="sidebar-container" aria-label={text({ id: "ui.workspace" })}>
      <div className="sidebar-main">
        <div className="nav-logo">
          {animation?.playSidebar ? (<AnimatedLogo key={animation.url} animation={animation} fallback={logo} />) : (<img className="nav-logo-image" src={logo} alt="" aria-hidden="true" />)}
          <GlobalSearch product={product} text={text} navigate={navigate} />
        </div>
        <div className="nav-list">
          <section className="nav-items" aria-labelledby="workspaceNavTitle" ref={nav}>
            <h3 id="workspaceNavTitle" className="nav-subtitle">
              {text({ id: "ui.workspace" })}
            </h3>
            {PAGES.map((item) => (<Fragment key={item.id}><button className={`tab-button nav-link${page === item.id ? " active" : ""}`} type="button" data-tab={item.id} aria-current={page === item.id ? "page" : undefined} onClick={() => navigate(item.id)}>
              <img className="nav-icon" src={iconUrl(item.icon)} alt="" aria-hidden="true" />
              <span className="nav-name">{text({ id: item.label })}</span>
              {item.id === LOG_PAGE && (<span className="nav-log-badge" hidden={unread === 0} aria-label={text({
                id: "ui.badge",
                params: { count: unread }
              })}>
                {unread > BADGE_LIMIT ? `${BADGE_LIMIT}+` : unread}
              </span>)}
            </button>
              {item.id === "settings" && (<button className="settings-overflow" type="button" aria-label={text({ id: "ui.settings.category.select" })} aria-haspopup="menu" aria-expanded={menuOpen} disabled={menuOpen} onClick={(event) => void openMenu(event.currentTarget)}><img src={iconUrl("overflow")} alt="" aria-hidden="true" /></button>)}
            </Fragment>))}
          </section>
        </div>
      </div>
      <div className="sidebar-footer">
        <button className="nav-link nav-quit" type="button" disabled={quitting} onClick={quit}>
          <span className="nav-icon nav-quit-icon" aria-hidden="true" />
          <span className="nav-name">{text({ id: "ui.quit" })}</span>
        </button>
      </div>
    </nav>
  </aside>);
}
