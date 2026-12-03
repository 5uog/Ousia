/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ApplicationFailure } from "../../config/shared/messages/failure";
import { createRoot } from "react-dom/client";
import { ROOT_ID } from "../../config/ui/document";
import { SPLASH_BRIDGE_KEY } from "../../config/ipc/channels";
import type { SplashApi } from "../../config/ipc/contract";
import { SPLASH } from "../../config/app/window";

declare global {
  interface Window {
    [SPLASH_BRIDGE_KEY]: SplashApi;
  }
}

const root = document.getElementById(ROOT_ID);
if (!root) throw new ApplicationFailure({ id: "error.ui.root" });

const renderer = createRoot(root);
const splash = window[SPLASH_BRIDGE_KEY];

void splash.logo().then((logo) => {
  renderer.render(<img src={logo} alt="" width={SPLASH.logoSize} height={SPLASH.logoSize} onLoad={(event) => {
    void event.currentTarget.decode().then(() => splash.ready(true), () => splash.ready(false));
  }} onError={() => splash.ready(false)} />);
}).catch(() => splash.ready(false));
