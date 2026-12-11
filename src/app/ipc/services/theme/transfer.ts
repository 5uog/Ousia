/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { open } from "node:fs/promises";
import { writeFileSync } from "node:fs";
import type { BrowserWindow } from "electron";
import { isThemeTransfer, THEME_TRANSFER, themeTransferImage } from "../../../../config/settings/theme/theme-transfer";
import type { ThemeTransfer, ThemeTransferCommand } from "../../../../config/settings/theme/theme-transfer";
import { themeDefinition } from "../../../../config/settings/theme/theme-presets";
import { GIF_MIME } from "../../../../config/settings/image/application-icon";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";
import { translate } from "../../../../config/shared/messages/catalog";
import type { ConfirmationAction } from "../../../../config/app/desktop/dialog";
import type { Snapshot } from "../../../../config/ipc/contract";
import type { Application } from "../../../startup/composition";
import type { Storage } from "../../../../storage/entry";
import type { validateBackground } from "../images/validation";
import { themeTransferDifferences } from "./differences";

function transferDiagnostic(error: unknown): string | undefined {
  if (!(error instanceof Error)) return undefined;

  const code = "code" in error && typeof error.code === "string" && /^[A-Z_0-9]+$/u.test(error.code) ? error.code : undefined;
  const syscall = "syscall" in error && typeof error.syscall === "string" && /^[a-z_]+$/u.test(error.syscall) ? error.syscall : undefined;
  return [error.name, code, syscall].filter(Boolean).join(" ");
}

export function createThemeTransfer(window: BrowserWindow, dialog: typeof import("electron").dialog, application: Application, storage: Storage, currentThemeRequest: (revision: number) => Snapshot, confirm: (action: ConfirmationAction, detail?: string) => Promise<boolean>, validateImage: (data: ArrayBuffer) => ReturnType<typeof validateBackground>) {
  async function exportTheme({ expectedRevision, id }: ThemeTransferCommand) {
    const current = currentThemeRequest(expectedRevision);
    const { appearance } = current;
    const preset = appearance.themePresets.entries.find((entry) => entry.id === id);
    if (id !== null && !preset) throw new ApplicationFailure({ id: "error.theme.preset.missing" });

    const definition = preset?.definition ?? themeDefinition(appearance);
    const name = preset?.name ?? translate(appearance.language, { id: "ui.theme.preset.current" });

    const background = definition.backgroundImage === null ? null : storage.appearance.read(definition.backgroundImage);
    const source = background === null ? null : validateImage(background);
    const encodedImage = background === null ? null : Buffer.from(background).toString(THEME_TRANSFER.imageEncoding);

    const portable = {
      name,
      definition: { ...definition, backgroundImage: null }
    };
    const transfer: ThemeTransfer = source?.mime === GIF_MIME && encodedImage !== null ? { ...portable, version: THEME_TRANSFER.gifVersion, backgroundAsset: encodedImage } : { ...portable, version: THEME_TRANSFER.version, backgroundPng: encodedImage };
    const data = Buffer.from(JSON.stringify(transfer, null, THEME_TRANSFER.indentation) + "\n", THEME_TRANSFER.encoding);

    if (!isThemeTransfer(transfer)) throw new ApplicationFailure({ id: "error.theme.transfer.invalid" });

    const result = await dialog.showSaveDialog(window, {
      title: translate(appearance.language, { id: "ui.theme.transfer.export" }),
      defaultPath: `${current.product}${THEME_TRANSFER.fileSuffix}`,
      filters: [
        {
          name: translate(appearance.language, { id: "ui.file.json" }),
          extensions: [THEME_TRANSFER.extension]
        }
      ]
    });

    currentThemeRequest(expectedRevision);
    if (result.canceled || !result.filePath) {
      application.log({ id: "log.theme.transfer.export_cancelled" });
      return false;
    }

    try {
      writeFileSync(result.filePath, data);
    } catch (error) {
      application.playSound("error");
      throw new ApplicationFailure({ id: "error.theme.transfer.invalid" }, transferDiagnostic(error));
    }

    application.log({ id: "log.theme.transfer.exported" });
    application.playSound("success");
    return true;
  }

  async function importTheme({ expectedRevision, id }: ThemeTransferCommand) {
    const current = currentThemeRequest(expectedRevision);
    const { appearance } = current;
    const preset = appearance.themePresets.entries.find((entry) => entry.id === id);
    if (id !== null && !preset) throw new ApplicationFailure({ id: "error.theme.preset.missing" });

    const result = await dialog.showOpenDialog(window, {
      title: translate(appearance.language, { id: "ui.theme.transfer.import" }),
      properties: ["openFile"],
      filters: [
        {
          name: translate(appearance.language, { id: "ui.file.json" }),
          extensions: [THEME_TRANSFER.extension]
        }
      ]
    });

    currentThemeRequest(expectedRevision);
    const path = result.filePaths[0];
    if (result.canceled || !path) return application.log({ id: "log.theme.transfer.import_cancelled" });

    const file = await open(path, "r").catch((error: unknown) => {
      throw new ApplicationFailure({ id: "error.theme.transfer.invalid" }, transferDiagnostic(error));
    });
    let raw: unknown;
    let failure: ApplicationFailure | undefined;
    try {
      const stat = await file.stat();
      if (!stat.isFile()) throw new ApplicationFailure({ id: "error.theme.transfer.invalid" });

      try {
        raw = JSON.parse(await file.readFile({ encoding: THEME_TRANSFER.encoding })) as unknown;
      } catch (error) {
        throw new ApplicationFailure({ id: "error.theme.transfer.invalid" }, transferDiagnostic(error));
      }
    } catch (error) {
      failure = error instanceof ApplicationFailure ? error : new ApplicationFailure({ id: "error.theme.transfer.invalid" }, transferDiagnostic(error));
    } finally {
      await file.close().catch((error: unknown) => {
        const detail = [failure?.diagnostic, transferDiagnostic(error)].filter(Boolean).join("\n");
        failure = new ApplicationFailure(failure?.error ?? { id: "error.theme.transfer.invalid" }, detail || undefined);
      });
    }

    if (failure) throw failure;

    if (!isThemeTransfer(raw)) throw new ApplicationFailure({ id: "error.theme.transfer.invalid" });

    const encodedImage = themeTransferImage(raw);
    let data: ArrayBuffer | null = null;
    if (encodedImage !== null) {
      const bytes = Buffer.from(encodedImage, THEME_TRANSFER.imageEncoding);
      if (bytes.toString(THEME_TRANSFER.imageEncoding) !== encodedImage) throw new ApplicationFailure({ id: "error.theme.transfer.invalid" });

      data = Uint8Array.from(bytes).buffer;
      const source = validateImage(data);
      if ((raw.version === THEME_TRANSFER.gifVersion) !== (source.mime === GIF_MIME)) throw new ApplicationFailure({ id: "error.theme.transfer.invalid" });
    }

    currentThemeRequest(expectedRevision);
    if (preset) {
      const previousImage = preset.definition.backgroundImage === null ? null : Buffer.from(storage.appearance.read(preset.definition.backgroundImage)).toString(THEME_TRANSFER.imageEncoding);
      const accepted = await confirm("overwriteTheme", themeTransferDifferences(appearance.language, preset.name, raw.name, preset.definition, raw.definition, previousImage !== encodedImage));

      currentThemeRequest(expectedRevision);
      if (!accepted) return application.log({ id: "log.theme.transfer.import_cancelled" });
    }

    const backgroundImage = data === null ? null : storage.appearance.commit(data);
    const saved = application.importThemePreset(expectedRevision, id, raw.name, { ...raw.definition, backgroundImage });
    if (saved.appearanceRevision !== expectedRevision) application.playSound("success");

    return saved;
  }

  return { exportTheme, importTheme };
}
