/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useId, useLayoutEffect, useRef, useState } from "react";
import { LANGUAGES } from "../../../config/settings/appearance/appearance";
import type { Language } from "../../../config/settings/appearance/appearance";
import { translate } from "../../../config/shared/messages/catalog";
import type { ConfirmationRequest } from "../../../config/app/desktop/dialog";

type Props = {
  request: ConfirmationRequest;
  respond: (accepted: boolean | null, language?: Language) => void
};

export function ConfirmationDialog({ request, respond }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const detailId = useId();
  const languageId = useId();
  const [language, setLanguage] = useState(request.licence?.initialLanguage);
  const content = request.licence && language ? request.licence.contents[language] : request;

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

  return (<dialog className={`settings-section confirmation-dialog${content.document ? " confirmation-dialog--document" : ""}`} lang={language} aria-label={content.message} aria-describedby={content.detail ? detailId : undefined} ref={dialog} onCancel={(event) => {
    event.preventDefault();
    respond(false);
  }}>
    <form method="dialog" onSubmit={(event) => {
      event.preventDefault();
      respond(true, request.licence ? language : undefined);
    }}>
      <h3>{content.message}</h3>
      {request.licence && language && <label htmlFor={languageId} className="confirmation-language">
        {translate(language, { id: "ui.licence.installer.select" })}
        <select id={languageId} value={language} onChange={(event) => {
          const selected = LANGUAGES.find((item) => item === event.target.value);
          if (selected) setLanguage(selected);
        }}>
          {LANGUAGES.map((item) => <option key={item} value={item} lang={item}>{translate(item, { id: "ui.licence.installer.name" })}</option>)}
        </select>
      </label>}
      {content.detail && <p id={detailId} className="confirmation-detail">{content.detail}</p>}
      {content.document && <article key={language} className="confirmation-document" tabIndex={0} aria-label={content.title}>{content.document}</article>}
      <div className="confirmation-actions">
        <button className="quiet-button" type="button" ref={cancel} onClick={() => respond(false)}>{content.cancel}</button>
        <button className="quiet-button" type="submit">{content.accept}</button>
      </div>
    </form>
  </dialog>);
}
