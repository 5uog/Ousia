/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useLayoutEffect, useRef } from "react";
import type { InstalledReleaseNotes } from "../../../config/settings/updates/state";
import type { Message } from "../../../config/shared/messages/types";

export function ReleaseNotesDialog({ notes, text, acknowledge }: {
  notes: InstalledReleaseNotes;
  text: (message: Message) => string;
  acknowledge: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;

    node.showModal();
    return () => node.close();
  }, []);

  return (<dialog className="settings-section confirmation-dialog" aria-label={text({ id: "ui.updates.notes.current" })} ref={dialog} onCancel={(event) => {
    event.preventDefault();
    acknowledge();
  }}>
    <h3>{text({ id: "ui.updates.notes.current" })}</h3>
    <p className="confirmation-detail">{notes.body}</p>
    <button className="quiet-button" type="button" onClick={acknowledge}>{text({ id: "ui.updates.notes.close" })}</button>
  </dialog>);
}
