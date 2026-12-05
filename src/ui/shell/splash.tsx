/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ApplicationFailure } from "../../config/shared/messages/failure";
import { createRoot } from "react-dom/client";
import { ROOT_ID } from "../../config/ui/document";
import { SPLASH_BRIDGE_KEY, SPLASH_PRESENTATION } from "../../config/ipc/channels";
import type { SplashApi, SplashLogo } from "../../config/ipc/contract";
import { SPLASH } from "../../config/app/window";
import { GIF_MIME, ICON_CROP } from "../../config/settings/application-icon";
import { cropGeometry } from "../../config/settings/icon-crop";
import { readBinaryChunks } from "../client/binary-read";

declare global {
  interface Window {
    [SPLASH_BRIDGE_KEY]: SplashApi;
  }
}

const root = document.getElementById(ROOT_ID);
if (!root) throw new ApplicationFailure({ id: "error.ui.root" });

const renderer = createRoot(root);
const splash = window[SPLASH_BRIDGE_KEY];

function renderStatic(logo: string) {
  renderer.render(<img key="static" src={logo} alt="" width={SPLASH.logoSize} height={SPLASH.logoSize} onLoad={(event) => {
    void event.currentTarget.decode().then(() => splash.ready(SPLASH_PRESENTATION.static), () => splash.ready(SPLASH_PRESENTATION.failed));
  }} onError={() => splash.ready(SPLASH_PRESENTATION.failed)} />);
}

async function renderLogo({ fallback, animation }: SplashLogo) {
  if (!animation) {
    renderStatic(fallback);
    return;
  }

  let url: string | undefined;

  try {
    const chunks = await readBinaryChunks(animation.byteLength, (offset) => splash.read(offset));
    if (!chunks) throw new ApplicationFailure({ id: "error.app.icon.invalid" });

    const source = URL.createObjectURL(new Blob(chunks, { type: GIF_MIME }));
    url = source;

    window.addEventListener("pagehide", () => URL.revokeObjectURL(source), { once: true });

    const { width, height } = cropGeometry(animation.metadata, animation.crop);
    const percent = (value: number) => `${100 * value / ICON_CROP.size}%`;
    const style = { width: percent(width), height: percent(height), left: percent(ICON_CROP.size / 2 + animation.crop.offsetX), top: percent(ICON_CROP.size / 2 + animation.crop.offsetY), transform: `translate(-50%, -50%) rotate(${animation.crop.rotation}deg)` };

    const useFallback = () => {
      URL.revokeObjectURL(source);
      renderStatic(fallback);
    };

    renderer.render(<div key="animated" className="splash-animation" style={{ width: SPLASH.logoSize, height: SPLASH.logoSize }}><img src={source} alt="" style={style} onLoad={(event) => {
      void event.currentTarget.decode().then(() => splash.ready(SPLASH_PRESENTATION.animated), useFallback);
    }} onError={useFallback} /></div>);
  } catch {
    if (url) URL.revokeObjectURL(url);

    renderStatic(fallback);
  }
}

void splash.logo().then(renderLogo).catch(() => splash.ready(SPLASH_PRESENTATION.failed));
