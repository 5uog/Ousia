/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useId, useLayoutEffect, useMemo, useRef } from "react";
import { micromark } from "micromark";
import { releaseNotesDocument } from "../../../config/settings/updates/release";
import type { InstalledReleaseNotes } from "../../../config/settings/updates/state";
import type { Message } from "../../../config/shared/messages/types";

export function ReleaseNotesDialog({ notes, text, acknowledge }: {
  notes: InstalledReleaseNotes;
  text: (message: Message) => string;
  acknowledge: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { title, body } = useMemo(() => releaseNotesDocument(notes.body), [notes.body]);
  const html = useMemo(() => micromark(body, { allowDangerousHtml: false, allowDangerousProtocol: false }), [body]);

  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;

    node.showModal();
    return () => node.close();
  }, []);

  return (<dialog className="settings-section confirmation-dialog release-notes-dialog" aria-labelledby={titleId} ref={dialog} onCancel={(event) => {
    event.preventDefault();
    acknowledge();
  }}>
    <h1 id={titleId} className="settings-section-title">{title}</h1>
    <article className="release-notes-document" dangerouslySetInnerHTML={{ __html: html }} />
    <div className="release-notes-actions">
      <button className="quiet-button" type="button" onClick={acknowledge}>{text({ id: "ui.updates.notes.close" })}</button>
    </div>
  </dialog>);
}
