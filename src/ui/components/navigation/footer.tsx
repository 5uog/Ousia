/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { ReactNode } from "react";
import type { Message } from "../../../config/shared/messages/types";

export function Footer({ version, text, children }: {
  version: string;
  children?: ReactNode;
  text: (message: Message) => string
}) {
  return (<footer className="workspace-footer">
    <div className="footer-controls">{children}</div>
    <span className="footer-version" aria-label={text({
      id: "ui.version.full",
      params: { version }
    })}>{text({
        id: "ui.version.short",
        params: { version }
      })}</span>
  </footer>);
}
