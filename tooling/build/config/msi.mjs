/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { posix } from "node:path";
import { LICENCE_RESOURCES } from "./licensing.mjs";

export const MSI_LOCALIZATION = Object.freeze({ file: posix.join(LICENCE_RESOURCES.directory, "msi-localization.wxl"), culture: "en-US", codepage: 932, namespace: "http://schemas.microsoft.com/wix/2006/localization" });

export const MSI_LICENCE_UI = Object.freeze({ insertion: '<UIRef Id="WixUI_InstallDir"/>', welcome: '<Publish Dialog="WelcomeDlg" Control="Next" Event="NewDialog" Value="InstallScopeDlg" Order="2">NOT Installed</Publish>', back: '<Publish Dialog="InstallScopeDlg" Control="Back" Event="NewDialog" Value="WelcomeDlg" Order="1">1</Publish>', scope: '<Publish Dialog="InstallScopeDlg" Control="Next" Property="WixAppFolder" Value="WixPerUserFolder" Order="1">!(wix.WixUISupportPerUser) AND NOT Privileged</Publish>', feature: '<Feature Id="ProductFeature" Absent="disallow">' });

export const MSI_LICENCE_ACCEPTANCE = Object.freeze({ en: "LicenseAccepted", ja: "OusiaJapaneseLicenceAccepted" });

export const MSI_LICENCE_LAYOUT = Object.freeze({
  dialog: { Width: 370, Height: 270 },
  banner: { X: 0, Y: 0, Width: 370, Height: 44 },
  bannerLine: { X: 0, Y: 44, Width: 370, Height: 0 },
  bottomLine: { X: 0, Y: 234, Width: 370, Height: 0 },
  languageDescription: { X: 20, Y: 60, Width: 330, Height: 40 },
  languageChoices: {
    en: { X: 20, Y: 110, Width: 150, Height: 28 },
    ja: { X: 200, Y: 110, Width: 150, Height: 28 }
  },
  title: { X: 15, Y: 6, Width: 340, Height: 15 },
  description: { X: 25, Y: 23, Width: 340, Height: 20 },
  text: { X: 20, Y: 60, Width: 330, Height: 140 },
  checkbox: { X: 20, Y: 207, Width: 330, Height: 18 },
  navigation: { Y: 243, Width: 56, Height: 17 },
  positions: { Back: 180, Next: 236, Cancel: 304 }
});
