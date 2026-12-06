/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useRef } from "react";
import type { Message } from "../../../config/shared/messages/types";

type Props = {
  text: (message: Message) => string;
  close: () => void;
  confirm: () => void
};

export function RestartConfirmation({ text, close, confirm }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (<dialog className="settings-section confirmation-dialog" aria-label={text({ id: "ui.restart.confirm" })} ref={dialog} onCancel={(event) => {
    event.preventDefault();
    close();
  }}>
    <form method="dialog" onSubmit={(event) => {
      event.preventDefault();
      confirm();
    }}>
      <h3>{text({ id: "ui.restart.confirm" })}</h3>
      <div className="confirmation-actions">
        <button className="quiet-button" type="button" onClick={close}>{text({ id: "ui.cancel" })}</button>
        <button className="quiet-button" type="submit">{text({ id: "ui.restart" })}</button>
      </div>
    </form>
  </dialog>);
}

export function TrayVisibilityConfirmation({ text, close, confirm }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (<dialog className="settings-section confirmation-dialog" aria-label={text({ id: "ui.desktop.tray.confirm" })} ref={dialog} onCancel={(event) => {
    event.preventDefault();
    close();
  }}>
    <form method="dialog" onSubmit={(event) => {
      event.preventDefault();
      confirm();
    }}>
      <h3>{text({ id: "ui.desktop.tray.confirm" })}</h3>
      <p>{text({ id: "ui.desktop.tray.confirm.detail" })}</p>
      <div className="confirmation-actions">
        <button className="quiet-button" type="button" onClick={close}>{text({ id: "ui.cancel" })}</button>
        <button className="quiet-button" type="submit">{text({ id: "ui.desktop.tray.confirm.action" })}</button>
      </div>
    </form>
  </dialog>);
}
