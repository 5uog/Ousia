/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const MSI_LICENCE_UI = Object.freeze({ insertion: '<UIRef Id="WixUI_InstallDir"/>', welcome: '<Publish Dialog="WelcomeDlg" Control="Next" Event="NewDialog" Value="InstallScopeDlg" Order="2">NOT Installed</Publish>', back: '<Publish Dialog="InstallScopeDlg" Control="Back" Event="NewDialog" Value="WelcomeDlg" Order="1">1</Publish>', scope: '<Publish Dialog="InstallScopeDlg" Control="Next" Property="WixAppFolder" Value="WixPerUserFolder" Order="1">!(wix.WixUISupportPerUser) AND NOT Privileged</Publish>', feature: '<Feature Id="ProductFeature" Absent="disallow">' });

export const MSI_LICENCE_ACCEPTANCE = Object.freeze({ en: "LicenseAccepted", ja: "OusiaJapaneseLicenceAccepted" });
