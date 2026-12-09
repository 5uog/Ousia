/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync, writeFileSync } from "node:fs";
import { LICENCE_LABELS, LICENCE_RESOURCES } from "../../../config/licensing.mjs";
import { MSI_LICENCE_ACCEPTANCE, MSI_LICENCE_LAYOUT, MSI_LICENCE_UI, MSI_LOCALIZATION } from "../../../config/msi.mjs";
import { absolute, requirePath } from "../../../../repository/src/filesystem/paths.mjs";
import messages from "../../../../messages/src/catalog.cjs";
import { installerReceipt, licenceIdentity } from "./documents.mjs";

const escape = (text) => text.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;").replace(/"/gu, "&quot;");

function publish(dialog, control, destination, order, condition) {
  return `<Publish Dialog="${dialog}" Control="${control}" Event="NewDialog" Value="${destination}" Order="${order}"><![CDATA[${condition}]]></Publish>`;
}

function geometry(dimensions) {
  return Object.entries(dimensions).map(([name, value]) => `${name}="${value}"`).join(" ");
}

function button(id, label, destination) {
  const { navigation, positions } = MSI_LICENCE_LAYOUT;
  const cancel = id === "Cancel";
  const attributes = geometry({ X: positions[id], ...navigation });

  return `<Control Id="${id}" Type="PushButton" ${attributes} Text="${escape(label)}"${cancel ? ' Cancel="yes"' : ""}>
      <Publish Event="${cancel ? "SpawnDialog" : "NewDialog"}" Value="${destination}">1</Publish>
    </Control>`;
}

function frame() {
  const { banner, bannerLine, bottomLine } = MSI_LICENCE_LAYOUT;
  return `<Control Id="BannerBitmap" Type="Bitmap" ${geometry(banner)} TabSkip="no" Text="!(loc.LicenseAgreementDlgBannerBitmap)"/>
    <Control Id="BannerLine" Type="Line" ${geometry(bannerLine)}/>
    <Control Id="BottomLine" Type="Line" ${geometry(bottomLine)}/>`;
}

function languageDialog() {
  const { dialog, languageDescription, languageChoices } = MSI_LICENCE_LAYOUT;
  const en = LICENCE_LABELS.en;
  const ja = LICENCE_LABELS.ja;
  const properties = [...Object.values(MSI_LICENCE_ACCEPTANCE), "OUSIA_LICENCE_ACCEPTED"];
  const reset = properties.map((property, index) => `<Publish Property="${property}" Value="{}" Order="${index + 1}">1</Publish>`).join("\n      ");

  return `<Dialog Id="OusiaLicenceLanguageDlg" ${geometry(dialog)} Title="${escape(en["ui.licence.installer.select"])}">
    ${frame()}
    <Control Id="Description" Type="Text" ${geometry(languageDescription)} Text="${escape(`${en["ui.licence.installer.select"]}\n${ja["ui.licence.installer.select"]}`)}"/>
    <Control Id="English" Type="PushButton" ${geometry(languageChoices.en)} Default="yes" Text="${escape(en["ui.licence.installer.name"])}">
      ${reset}
      <Publish Event="NewDialog" Value="LicenseAgreementDlg" Order="${properties.length + 1}">1</Publish>
    </Control>
    <Control Id="Japanese" Type="PushButton" ${geometry(languageChoices.ja)} Text="${escape(ja["ui.licence.installer.name"])}">
      ${reset}
      <Publish Event="NewDialog" Value="OusiaJapaneseLicenceDlg" Order="${properties.length + 1}">1</Publish>
    </Control>
    ${button("Back", en["ui.licence.installer.back"], "WelcomeDlg")}
    ${button("Cancel", en["ui.licence.installer.cancel"], "CancelDlg")}
  </Dialog>`;
}

function japaneseDialog(path) {
  const layout = MSI_LICENCE_LAYOUT;
  const labels = LICENCE_LABELS.ja;
  const property = MSI_LICENCE_ACCEPTANCE.ja;
  const next = geometry({ X: layout.positions.Next, ...layout.navigation });

  return `<Dialog Id="OusiaJapaneseLicenceDlg" ${geometry(layout.dialog)} Title="${escape(labels["ui.licence.title"])}">
    ${frame()}
    <Control Id="Title" Type="Text" ${geometry(layout.title)} Transparent="yes" NoPrefix="yes" Text="${escape(labels["ui.licence.title"])}"/>
    <Control Id="Description" Type="Text" ${geometry(layout.description)} Transparent="yes" NoPrefix="yes" Text="${escape(labels["ui.licence.installer.read"])}"/>
    <Control Id="LicenseText" Type="ScrollableText" ${geometry(layout.text)} Sunken="yes" TabSkip="no"><Text SourceFile="${escape(path)}"/></Control>
    <Control Id="LicenseAcceptedCheckBox" Type="CheckBox" ${geometry(layout.checkbox)} CheckBoxValue="1" Property="${property}" Text="${escape(labels["ui.licence.accept"])}"/>
    ${button("Back", labels["ui.licence.installer.back"], "OusiaLicenceLanguageDlg")}
    <Control Id="Next" Type="PushButton" ${next} Default="yes" Text="${escape(labels["ui.licence.installer.next"])}">
      <Condition Action="disable"><![CDATA[${property} <> "1"]]></Condition>
      <Condition Action="enable">${property} = "1"</Condition>
    </Control>
    ${button("Cancel", labels["ui.licence.installer.cancel"], "CancelDlg")}
  </Dialog>`;
}

export function bindMsiLicence(project, paths, identity) {
  const { insertion, welcome, back, feature, scope } = MSI_LICENCE_UI;
  for (const anchor of [insertion, welcome, back, feature, scope]) {
    if (project.indexOf(anchor) === -1 || project.indexOf(anchor) !== project.lastIndexOf(anchor)) throw new Error(messages.errorText("tooling.licence.msi_template"));
  }

  const { registryKey, registryValue } = LICENCE_RESOURCES.receipt;
  const tokens = Object.fromEntries(Object.keys(paths).map((language) => [language, installerReceipt(identity, language)]));
  const matches = (property) => `(${Object.values(tokens).map((token) => `${property} = "${token}"`).join(" OR ")})`;
  const previous = matches("OUSIA_LICENCE_RECEIPT");
  const accepted = matches("OUSIA_LICENCE_ACCEPTED");
  const properties = `<Property Id="OUSIA_LICENCE_RECEIPT" Secure="yes"><RegistrySearch Id="OusiaLicenceRegistry" Root="HKCU" Key="${escape(registryKey)}" Name="${escape(registryValue)}" Type="raw" Win64="yes"/></Property>
      <Property Id="OUSIA_LICENCE_ACCEPTED" Secure="yes"/>
      <WixVariable Id="WixUILicenseRtf" Value="${escape(paths.en)}"/>
      <CustomAction Id="OusiaRequireLicence" Error="${escape(LICENCE_LABELS.en["ui.licence.installer.required"])}"/>
      <InstallExecuteSequence><Custom Action="OusiaRequireLicence" Before="InstallInitialize"><![CDATA[NOT (Installed AND REMOVE = "ALL") AND NOT (${previous} OR ${accepted})]]></Custom></InstallExecuteSequence>`;

  const routes = ['<DialogRef Id="InstallScopeDlg"/>', languageDialog(), japaneseDialog(paths.ja), publish("WelcomeDlg", "Next", "InstallScopeDlg", 3, `NOT Installed AND ${previous}`), publish("WelcomeDlg", "Next", "OusiaLicenceLanguageDlg", 3, `NOT Installed AND NOT ${previous}`), publish("LicenseAgreementDlg", "Back", "OusiaLicenceLanguageDlg", 2, "1")];

  for (const [language, dialog] of [
    ["en", "LicenseAgreementDlg"],
    ["ja", "OusiaJapaneseLicenceDlg"]
  ]) {
    const condition = `${MSI_LICENCE_ACCEPTANCE[language]} = "1"`;
    routes.push(`<Publish Dialog="${dialog}" Control="Next" Property="OUSIA_LICENCE_ACCEPTED" Value="${escape(tokens[language])}" Order="2">${condition}</Publish>`, publish(dialog, "Next", "InstallScopeDlg", 3, condition));
  }

  const receipt = `<DirectoryRef Id="APPLICATIONFOLDER"><Component Id="OusiaLicenceReceipt" Guid="*" Win64="yes" Permanent="yes"><Condition><![CDATA[${accepted}]]></Condition><RegistryValue Root="HKCU" Key="${escape(registryKey)}" Name="${escape(registryValue)}" Type="string" Value="[OUSIA_LICENCE_ACCEPTED]" KeyPath="yes"/></Component></DirectoryRef>`;
  const scopeBack = [publish("InstallScopeDlg", "Back", "WelcomeDlg", 2, previous), publish("InstallScopeDlg", "Back", "OusiaLicenceLanguageDlg", 2, `NOT ${previous}`)].join("\n        ");

  return project.replace(insertion, () => `${properties}\n      ${insertion}`).replace(welcome, () => routes.join("\n        ")).replace(back, () => scopeBack).replace(feature, () => `${receipt}\n    ${feature}\n      <ComponentRef Id="OusiaLicenceReceipt"/>`);
}

export function prepareMsiLicence() {
  const { file, culture, codepage, namespace } = MSI_LOCALIZATION;
  writeFileSync(absolute(file), `<?xml version="1.0" encoding="utf-8"?>\n<WixLocalization Culture="${culture}" Codepage="${codepage}" xmlns="${namespace}"/>\n`);
}

export default async function msiProjectCreated(projectFile) {
  const project = readFileSync(projectFile, "utf8");
  const paths = Object.fromEntries(Object.entries(LICENCE_RESOURCES.rtf).map(([language, path]) => [language, requirePath(path)]));
  writeFileSync(projectFile, bindMsiLicence(project, paths, licenceIdentity()));
}
