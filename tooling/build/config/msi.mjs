/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { posix } from "node:path";
import { LICENCE_RESOURCES } from "./licensing.mjs";

export const MSI_LOCALIZATION = Object.freeze({ file: posix.join(LICENCE_RESOURCES.directory, "msi-localization.wxl"), culture: "en-US", codepage: 932, namespace: "http://schemas.microsoft.com/wix/2006/localization" });

export const MSI_LICENCE_UI = Object.freeze({ insertion: '<UIRef Id="WixUI_InstallDir"/>', welcome: '<Publish Dialog="WelcomeDlg" Control="Next" Event="NewDialog" Value="InstallScopeDlg" Order="2">NOT Installed</Publish>', back: '<Publish Dialog="InstallScopeDlg" Control="Back" Event="NewDialog" Value="WelcomeDlg" Order="1">1</Publish>', scope: '<Publish Dialog="InstallScopeDlg" Control="Next" Property="WixAppFolder" Value="WixPerUserFolder" Order="1">!(wix.WixUISupportPerUser) AND NOT Privileged</Publish>', feature: '<Feature Id="ProductFeature" Absent="disallow">' });

export const MSI_LICENCE_ACCEPTANCE = Object.freeze({ en: "LicenseAccepted", ja: "OusiaJapaneseLicenceAccepted" });
