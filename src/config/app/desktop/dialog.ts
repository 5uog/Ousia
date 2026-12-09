/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { LANGUAGES } from "../../settings/appearance/appearance";
import type { Language } from "../../settings/appearance/appearance";
import type { ParameterlessMessageId } from "../../shared/messages/types";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";

export const CONFIRMATION_STYLES = ["application", "system"] as const;
export type ConfirmationStyle = (typeof CONFIRMATION_STYLES)[number];
export const DEFAULT_CONFIRMATION_STYLE: ConfirmationStyle = "application";

export function isConfirmationStyle(value: unknown): value is ConfirmationStyle {
  return CONFIRMATION_STYLES.some((style) => style === value);
}

export const CONFIRMATION_ACTIONS = {
  licence: { title: "ui.licence.title", message: "ui.licence.confirm", detail: "ui.licence.read", accept: "ui.licence.accept", cancel: "ui.licence.decline", type: "question" },
  quit: { title: "ui.quit", message: "ui.quit.confirm", accept: "ui.quit", type: "question" },
  restoreUpdateBackup: { title: "ui.updates.restore", message: "ui.updates.restore.confirm", accept: "ui.updates.restore", type: "warning" },
  restart: { title: "ui.restart", message: "ui.restart.confirm", accept: "ui.restart", type: "question" },
  tray: { title: "ui.desktop.tray.confirm.action", message: "ui.desktop.tray.confirm", detail: "ui.desktop.tray.confirm.detail", accept: "ui.desktop.tray.confirm.action", type: "warning" },
  removeJob: { title: "ui.jobs.remove", message: "ui.jobs.remove_confirm", accept: "ui.jobs.remove", type: "warning" },
  reset: { title: "ui.debug.reset", message: "ui.debug.reset.confirm", detail: "ui.debug.reset.detail", accept: "ui.debug.reset", type: "warning" },
  overwriteTheme: { title: "ui.theme.transfer.import", message: "ui.theme.transfer.overwrite", accept: "ui.theme.transfer.replace", type: "warning" }
} as const satisfies Record<string, {
  title: ParameterlessMessageId;
  message: ParameterlessMessageId;
  accept: ParameterlessMessageId;
  detail?: ParameterlessMessageId;
  cancel?: ParameterlessMessageId;
  type: "question" | "warning"
}>;
export type ConfirmationAction = keyof typeof CONFIRMATION_ACTIONS;
export const RENDERER_CONFIRMATION_ACTIONS = ["tray"] as const satisfies readonly ConfirmationAction[];
export type RendererConfirmationAction = (typeof RENDERER_CONFIRMATION_ACTIONS)[number];

export function isRendererConfirmationAction(value: unknown): value is RendererConfirmationAction {
  return RENDERER_CONFIRMATION_ACTIONS.some((action) => action === value);
}

export type ConfirmationContent = Readonly<{
  title: string;
  message: string;
  detail: string | undefined;
  document?: string;
  accept: string;
  cancel: string;
  type: "question" | "warning"
}>;

export type LicenceConfirmation = Readonly<{
  initialLanguage: Language;
  contents: Readonly<Record<Language, ConfirmationContent>>
}>;

export type ConfirmationRequest = ConfirmationContent & {
  id: number;
  licence?: LicenceConfirmation
};
export type ConfirmationResponse = Readonly<{
  id: number;
  accepted: boolean | null;
  language?: Language
}>;

export function isConfirmationResponse(value: unknown): value is ConfirmationResponse {
  if (exactRecord(value, ["id", "accepted", "language"])) return isNonnegativeInteger(value.id) && value.accepted === true && LANGUAGES.some((language) => language === value.language);

  return exactRecord(value, ["id", "accepted"]) && isNonnegativeInteger(value.id) && (typeof value.accepted === "boolean" || value.accepted === null);
}

export const CONFIRMATION_DIALOG = Object.freeze({ cancel: 0, confirm: 1, back: 2 });
