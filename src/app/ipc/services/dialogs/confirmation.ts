/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { BrowserWindow } from "electron";
import { PRODUCT } from "../../../../config/app/paths";
import { CONFIRMATION_ACTIONS, CONFIRMATION_DIALOG } from "../../../../config/app/desktop/dialog";
import type { ConfirmationAction, ConfirmationContent, ConfirmationRequest, ConfirmationResponse, ConfirmationStyle, LicenceConfirmation } from "../../../../config/app/desktop/dialog";
import { LANGUAGES } from "../../../../config/settings/appearance/appearance";
import type { Language } from "../../../../config/settings/appearance/appearance";
import { translate } from "../../../../config/shared/messages/catalog";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";

export function confirmationContent(language: Language, action: ConfirmationAction, detail?: string): ConfirmationContent {
  const definition = CONFIRMATION_ACTIONS[action];
  const document = action === "licence" ? detail : undefined;
  const description = document !== undefined ? undefined : detail ?? ("detail" in definition ? translate(language, { id: definition.detail }) : undefined);

  return { title: action === "quit" ? PRODUCT.name : translate(language, { id: definition.title }), message: translate(language, { id: definition.message }), detail: description, ...(document === undefined ? {} : { document }), accept: translate(language, { id: definition.accept }), cancel: translate(language, { id: "cancel" in definition ? definition.cancel : "ui.cancel" }), type: definition.type };
}

export function licenceConfirmation(language: Language, document: (language: Language) => string): LicenceConfirmation {
  return {
    initialLanguage: language,
    contents: { en: confirmationContent("en", "licence", document("en")), ja: confirmationContent("ja", "licence", document("ja")) }
  };
}

async function selectNativeLicenceLanguage(dialog: typeof import("electron").dialog, parent: BrowserWindow | null, language: Language): Promise<Language | null> {
  const labels = LANGUAGES.map((item) => translate(item, { id: "ui.licence.installer.name" }));
  const prompt = LANGUAGES.map((item) => translate(item, { id: "ui.licence.installer.select" })).join("\n");
  const cancel = labels.length;

  const options = {
    type: "question" as const,
    title: translate(language, { id: "ui.licence.title" }),
    message: prompt,
    buttons: [...labels, translate(language, { id: "ui.cancel" })],
    defaultId: LANGUAGES.indexOf(language),
    cancelId: cancel,
    noLink: true
  };

  const result = await (parent ? dialog.showMessageBox(parent, options) : dialog.showMessageBox(options));

  return LANGUAGES[result.response] ?? null;
}

function nativeConfirmationOptions(content: ConfirmationContent) {
  return {
    type: content.type,
    title: content.title,
    message: content.message,
    ...(content.detail === undefined ? {} : { detail: content.detail }),
    buttons: [content.cancel, content.accept],
    defaultId: CONFIRMATION_DIALOG.cancel,
    cancelId: CONFIRMATION_DIALOG.cancel,
    noLink: true
  };
}

export async function showNativeConfirmation(dialog: typeof import("electron").dialog, parent: BrowserWindow | null, content: ConfirmationContent): Promise<boolean> {
  const options = nativeConfirmationOptions(content);
  const result = await (parent ? dialog.showMessageBox(parent, options) : dialog.showMessageBox(options));
  return result.response === CONFIRMATION_DIALOG.confirm;
}

export async function showNativeLicenceConfirmation(dialog: typeof import("electron").dialog, parent: () => BrowserWindow | null, initialLanguage: Language, open: (language: Language) => Promise<void>, current: () => boolean): Promise<Language | null> {
  let language = initialLanguage;

  while (current()) {
    const selected = await selectNativeLicenceLanguage(dialog, parent(), language);
    if (selected === null || !current()) return null;

    language = selected;
    await open(language);
    if (!current()) return null;

    const options = nativeConfirmationOptions(confirmationContent(language, "licence"));
    options.buttons.push(translate(language, { id: "ui.licence.installer.back" }));
    const window = parent();
    const result = await (window ? dialog.showMessageBox(window, options) : dialog.showMessageBox(options));
    if (!current()) return null;
    if (result.response === CONFIRMATION_DIALOG.confirm) return language;
    if (result.response !== CONFIRMATION_DIALOG.back) return null;
  }

  return null;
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
    licence: boolean;
    resolve: (accepted: boolean | Language) => void;
    reject: (error: unknown) => void
  } | null = null;
  let tail = Promise.resolve();

  function enqueue(content: ConfirmationContent, licence?: LicenceConfirmation, nativeLicence?: (current: () => boolean) => Promise<Language | null>): Promise<boolean | Language> {
    const requestedGeneration = generation;
    const result = tail.then(async () => {
      if (disposed) return false;
      if (requestedGeneration !== generation) throw unavailableConfirmation();

      if (style() === "system") {
        const current = () => !disposed && requestedGeneration === generation;
        const accepted = nativeLicence ? await nativeLicence(current) ?? false : await native(content);
        if (disposed) return false;
        if (requestedGeneration !== generation) throw unavailableConfirmation();

        return accepted;
      }

      const id = ++sequence;
      return new Promise<boolean | Language>((resolve, reject) => {
        pending = { id, licence: licence !== undefined, resolve, reject };
        try {
          send({ ...content, id, ...(licence ? { licence } : {}) });
        } catch (error) {
          pending = null;
          reject(error);
        }
      });
    });

    tail = result.then(() => undefined, () => undefined);
    return result;
  }

  async function request(content: ConfirmationContent): Promise<boolean> {
    return await enqueue(content) === true;
  }

  async function requestLicence(licence: LicenceConfirmation, nativeLicence: (current: () => boolean) => Promise<Language | null>): Promise<Language | null> {
    const result = await enqueue(licence.contents[licence.initialLanguage], licence, nativeLicence);
    return typeof result === "string" ? result : null;
  }

  function respond({ id, accepted, language }: ConfirmationResponse): boolean {
    if (!pending || pending.id !== id || disposed) return false;
    if (accepted === true && pending.licence !== (language !== undefined)) return false;
    if (language !== undefined && (!pending.licence || accepted !== true || !LANGUAGES.includes(language))) return false;

    const { resolve, reject } = pending;
    pending = null;

    if (accepted === null) reject(unavailableConfirmation());
    else resolve(language ?? accepted);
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
    requestLicence,
    respond,
    invalidate,
    dispose,
    presenting: () => pending !== null
  };
}

export function unavailableConfirmation(): ApplicationFailure {
  return new ApplicationFailure({ id: "error.app.confirmation.unavailable" });
}
