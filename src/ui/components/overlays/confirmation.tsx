/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useId, useLayoutEffect, useRef } from "react";
import type { ConfirmationRequest } from "../../../config/app/desktop/dialog";

type Props = {
  request: ConfirmationRequest;
  respond: (accepted: boolean | null) => void
};

export function ConfirmationDialog({ request, respond }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const detailId = useId();

  useLayoutEffect(() => {
    try {
      if (!dialog.current) {
        respond(null);
        return;
      }

      dialog.current.showModal();
      cancel.current?.focus();
    } catch {
      respond(null);
    }
  }, []);

  return (<dialog className={`settings-section confirmation-dialog${request.document ? " confirmation-dialog--document" : ""}`} aria-label={request.message} aria-describedby={request.detail ? detailId : undefined} ref={dialog} onCancel={(event) => {
    event.preventDefault();
    respond(false);
  }}>
    <form method="dialog" onSubmit={(event) => {
      event.preventDefault();
      respond(true);
    }}>
      <h3>{request.message}</h3>
      {request.detail && <p id={detailId} className="confirmation-detail">{request.detail}</p>}
      {request.document && <article className="confirmation-document" tabIndex={0} aria-label={request.title}>{request.document}</article>}
      <div className="confirmation-actions">
        <button className="quiet-button" type="button" ref={cancel} onClick={() => respond(false)}>{request.cancel}</button>
        <button className="quiet-button" type="submit">{request.accept}</button>
      </div>
    </form>
  </dialog>);
}
