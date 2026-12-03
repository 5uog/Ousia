/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useLayoutEffect, useRef, useState } from "react";
import { ICON_CROP } from "../../config/settings/application-icons";
import { cropGeometry } from "../../config/settings/icon-crop";
import type { RegisteredGif } from "../client/application-icon";
import { PAGES, LOG_PAGE } from "../../config/ui/navigation";
import type { Page } from "../../config/ui/navigation";
import { iconUrl } from "../../config/ui/assets";
import { BADGE_LIMIT } from "../../config/ui/logs";
import type { Message } from "../../config/shared/messages/types";
import { GlobalSearch } from "./search";

type Props = {
  product: string;
  logo: string;
  animation: RegisteredGif | null;
  page: Page;
  unread: number;
  text: (message: Message) => string;
  navigate: (page: Page, target?: string) => void;
  quit: () => void;
  quitting: boolean;
};

function AnimatedLogo({ animation, fallback }: {
  animation: RegisteredGif;
  fallback: string
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return (<img className="nav-logo-image" src={fallback} alt="" aria-hidden="true" />);
  const { width, height } = cropGeometry(animation.metadata, animation.crop);
  const percent = (value: number) => `${100 * value / ICON_CROP.size}%`;
  const style = { width: percent(width), height: percent(height), left: percent(ICON_CROP.size / 2 + animation.crop.offsetX), top: percent(ICON_CROP.size / 2 + animation.crop.offsetY), transform: `translate(-50%, -50%) rotate(${animation.crop.rotation}deg)` };
  return (<span className="nav-logo-image nav-logo-animation" aria-hidden="true"><img src={animation.url} alt="" style={style} onError={() => setFailed(true)} /></span>);
}

export function Sidebar({ product, logo, animation, page, unread, text, navigate, quit, quitting }: Props) {
  const nav = useRef<HTMLElement>(null);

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
            {PAGES.map((item) => (<button key={item.id} className={`tab-button nav-link${page === item.id ? " active" : ""}`} type="button" data-tab={item.id} aria-current={page === item.id ? "page" : undefined} onClick={() => navigate(item.id)}>
              <img className="nav-icon" src={iconUrl(item.icon)} alt="" aria-hidden="true" />
              <span className="nav-name">{text({ id: item.label })}</span>
              {item.id === LOG_PAGE && (<span className="nav-log-badge" hidden={unread === 0} aria-label={text({
                id: "ui.badge",
                params: { count: unread }
              })}>
                {unread > BADGE_LIMIT ? `${BADGE_LIMIT}+` : unread}
              </span>)}
            </button>))}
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
