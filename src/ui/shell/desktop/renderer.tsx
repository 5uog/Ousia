/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ApplicationFailure } from "../../../config/shared/messages/failure";
import { createRoot } from "react-dom/client";
import { ROOT_ID } from "../../../config/ui/document";
import { App } from "./app";

const root = document.getElementById(ROOT_ID);
if (!root) throw new ApplicationFailure({ id: "error.ui.root" });

createRoot(root).render(<App />);
