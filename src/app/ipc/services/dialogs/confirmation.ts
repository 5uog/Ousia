/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { BrowserWindow } from "electron";
import { PRODUCT } from "../../../../config/app/paths";
import { CONFIRMATION_ACTIONS, CONFIRMATION_DIALOG } from "../../../../config/app/desktop/dialog";
import type { ConfirmationAction, ConfirmationContent, ConfirmationRequest, ConfirmationResponse, ConfirmationStyle } from "../../../../config/app/desktop/dialog";
import type { Language } from "../../../../config/settings/appearance/appearance";
import { translate } from "../../../../config/shared/messages/catalog";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";

export function confirmationContent(language: Language, action: ConfirmationAction, detail?: string): ConfirmationContent {
  const definition = CONFIRMATION_ACTIONS[action];
  const document = action === "licence" ? detail : undefined;
  const description = document !== undefined ? undefined : detail ?? ("detail" in definition ? translate(language, { id: definition.detail }) : undefined);

  return {
    title: action === "quit" ? PRODUCT.name : translate(language, { id: definition.title }),
    message: translate(language, { id: definition.message }),
    detail: description,
    ...(document === undefined ? {} : { document }),

    accept: translate(language, { id: definition.accept }),
    cancel: translate(language, { id: "cancel" in definition ? definition.cancel : "ui.cancel" }),
    type: definition.type
  };
}

export async function showNativeConfirmation(dialog: typeof import("electron").dialog, parent: BrowserWindow | null, content: ConfirmationContent): Promise<boolean> {
  const options = {
    type: content.type,
    title: content.title,
    message: content.message,
    ...(content.detail === undefined ? {} : { detail: content.detail }),
    buttons: [content.cancel, content.accept],
    defaultId: CONFIRMATION_DIALOG.cancel,
    cancelId: CONFIRMATION_DIALOG.cancel,
    noLink: true
  };
  const result = await (parent ? dialog.showMessageBox(parent, options) : dialog.showMessageBox(options));
  return result.response === CONFIRMATION_DIALOG.confirm;
}

interface ConfirmationPresentation {
  style: () => ConfirmationStyle;
  native: (content: ConfirmationContent) => Promise<boolean>;
  send: (request: ConfirmationRequest) => void
}

export function createConfirmationBroker({ style, native, send }: ConfirmationPresentation) {
  let sequence = 0;
  let generation = 0;
  let disposed = false;
  let pending: {
    id: number;
    resolve: (accepted: boolean) => void;
    reject: (error: unknown) => void
  } | null = null;
  let tail = Promise.resolve();

  function request(content: ConfirmationContent): Promise<boolean> {
    const requestedGeneration = generation;
    const result = tail.then(async () => {
      if (disposed) return false;
      if (requestedGeneration !== generation) throw unavailableConfirmation();

      if (style() === "system") {
        const accepted = await native(content);
        if (disposed) return false;
        if (requestedGeneration !== generation) throw unavailableConfirmation();

        return accepted;
      }

      const id = ++sequence;
      return new Promise<boolean>((resolve, reject) => {
        pending = { id, resolve, reject };
        try {
          send({ ...content, id });
        } catch (error) {
          pending = null;
          reject(error);
        }
      });
    });

    tail = result.then(() => undefined, () => undefined);
    return result;
  }

  function respond({ id, accepted }: ConfirmationResponse): boolean {
    if (!pending || pending.id !== id || disposed) return false;

    const { resolve, reject } = pending;
    pending = null;

    if (accepted === null) reject(unavailableConfirmation());
    else resolve(accepted);
    return true;
  }

  function cancel() {
    const request = pending;
    pending = null;
    request?.resolve(false);
  }

  function invalidate() {
    generation++;

    const request = pending;
    pending = null;
    request?.reject(unavailableConfirmation());
  }

  function dispose() {
    disposed = true;
    cancel();
  }

  return {
    request,
    respond,
    invalidate,
    dispose,
    presenting: () => pending !== null
  };
}

export function unavailableConfirmation(): ApplicationFailure {
  return new ApplicationFailure({ id: "error.app.confirmation.unavailable" });
}
