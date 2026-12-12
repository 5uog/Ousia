/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, chmodSync, cpSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { encodeAgreementRtf, installerReceipt, licenceIdentity, prepareLicenceResources } from "../../../build/src/distribution/licensing/documents.mjs";
import { nsisLicenceInclude } from "../../../build/src/distribution/licensing/nsis.mjs";
import { appImageLicenceScript, bindAppImageLicence } from "../../../build/src/distribution/licensing/appimage.mjs";
import { collectRuntimeNotices } from "../../../build/src/distribution/licensing/notices.mjs";
import msiProjectCreated, { bindMsiLicence, prepareMsiLicence } from "../../../build/src/distribution/licensing/msi.mjs";
import pkgDistributionCreated, { bindPkgLicence, preparePkgLicence, verifyPkgLicenceResources } from "../../../build/src/distribution/licensing/pkg.mjs";
import { MSI_LOCALIZATION } from "../../../build/config/msi.mjs";
import { LICENCE_LABELS, LICENCE_RESOURCES, PKG_LICENCE } from "../../../build/config/licensing.mjs";
import { distribution } from "../../../build/src/distribution/distribution.mjs";
import { JAVASCRIPT_FIXTURE_ROOT } from "../../../repository/config/paths.mjs";
import { absolute } from "../../../repository/src/filesystem/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { licensingCases as testData } from "../fixtures/distribution/licensing.fixture.mjs";

test(messages.logText("test.distribution.licence-documents"), () => {
  const samples = testData.distributionLicenceDocuments;
  assert.equal(encodeAgreementRtf(samples.agreementText), samples.escapedAgreementRtf);

  prepareLicenceResources();
  const en = readFileSync(absolute(samples.englishDocument), "utf8");
  const ja = readFileSync(absolute(samples.japaneseDocument), "utf8");
  const windows = distribution(samples.windowsPlatform, samples.x64Architecture).configuration;
  const mac = distribution(samples.macPlatform, samples.arm64Architecture).configuration;
  const linux = distribution(samples.linuxPlatform, samples.x64Architecture).configuration;

  assert.equal(linux.appImage.license, null);
  assert.equal(Object.hasOwn(windows.nsis, samples.embeddedLicenseKey), false);
  assert.equal(windows.nsis.include, LICENCE_RESOURCES.nsisInclude);
  assert.equal(readFileSync(absolute(LICENCE_RESOURCES.rtf.en), "utf8"), encodeAgreementRtf(en));
  assert.equal(readFileSync(absolute(LICENCE_RESOURCES.rtf.ja), "utf8"), encodeAgreementRtf(ja));
  assert.equal(mac.pkg.license, LICENCE_RESOURCES.rtf.en);
  assert.deepEqual(mac.pkg.productbuild, [samples.resourcesArgument, absolute(PKG_LICENCE.resources)]);
  assert.equal(mac.pkgDistributionCreated, PKG_LICENCE.hook);
  assert.equal(Object.hasOwn(mac, samples.dmgConfigurationKey), false);
  assert.equal(windows.nsis.oneClick, false);
  assert.equal(windows.msi.oneClick, false);
  prepareMsiLicence();
  assert.deepEqual(windows.msi.additionalLightArgs, [samples.cultureArgument, samples.localizationArgument, absolute(MSI_LOCALIZATION.file)]);
  const localization = readFileSync(windows.msi.additionalLightArgs[2], "utf8");
  assert.match(localization, samples.localizationPattern());
  assert.ok(windows.fileOptions.extraResources.some(({ from, to }) => from === "LICENSES/EULA.en.txt" && to === from));
  assert.ok(windows.fileOptions.extraResources.some(({ from, to }) => from === "LICENSES/EULA.ja.txt" && to === from));
});

test(messages.logText("test.distribution.licence-pkg"), async () => {
  const samples = testData.distributionLicencePkg;
  prepareLicenceResources();
  preparePkgLicence();
  const root = absolute(PKG_LICENCE.resources);
  const directory = mkdtempSync(join(tmpdir(), samples.temporaryScope));

  try {
    const resources = join(directory, samples.resourcesDirectory);
    cpSync(root, resources, { recursive: true });
    const english = readFileSync(absolute(LICENCE_RESOURCES.rtf.en));
    const japanese = readFileSync(absolute(LICENCE_RESOURCES.rtf.ja));
    const englishPath = join(resources, samples.englishLocalizationDirectory, samples.localizedLicenseFilename);
    const japanesePath = join(resources, samples.japaneseLocalizationDirectory, samples.localizedLicenseFilename);
    const globalPath = join(resources, samples.globalLicenseFilename);

    assert.equal(english.equals(japanese), false);
    assert.ok(readFileSync(englishPath).equals(english));
    assert.ok(readFileSync(japanesePath).equals(japanese));
    assert.equal(existsSync(globalPath), false);

    const file = join(directory, samples.distributionFilename);
    const distribution = samples.distributionDocument;
    writeFileSync(file, distribution);
    await pkgDistributionCreated(file);
    const result = readFileSync(file, "utf8");
    assert.match(result, samples.licenseFilePattern());
    assert.match(result, samples.licenseMimeTypePattern());
    assert.match(result, samples.packageReferencePattern());
    verifyPkgLicenceResources(resources, result);

    writeFileSync(globalPath, english);
    assert.throws(() => verifyPkgLicenceResources(resources, result));
    rmSync(globalPath);

    writeFileSync(japanesePath, english);
    assert.throws(() => verifyPkgLicenceResources(resources, result));
    rmSync(japanesePath);
    assert.throws(() => verifyPkgLicenceResources(resources, result));
    writeFileSync(japanesePath, japanese);
    verifyPkgLicenceResources(resources, result);

    assert.throws(() => verifyPkgLicenceResources(resources, result.replace(samples.validMimeAttribute, samples.invalidMimeAttribute)));
    assert.throws(() => verifyPkgLicenceResources(resources, result.replace(samples.validFileAttribute, samples.invalidFileAttribute)));
    assert.throws(() => bindPkgLicence(samples.missingLicenseDocument));
    assert.throws(() => bindPkgLicence(samples.duplicateLicenseDocument));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.distribution.licence-msi"), async () => {
  const samples = testData.distributionLicenceMsi;
  const template = readFileSync(absolute(`${JAVASCRIPT_FIXTURE_ROOT}/distribution/wix/msi.fixture.xml`), "utf8");
  const paths = samples.agreementPaths();
  const identity = licenceIdentity();
  const transformed = bindMsiLicence(template, paths, identity);

  assert.ok(transformed.includes(samples.escapedEnglishPathAttribute));
  assert.ok(transformed.includes(samples.escapedJapanesePathAttribute));
  assert.match(transformed, samples.languageDialogPattern());
  assert.match(transformed, samples.japaneseDialogPattern());
  assert.doesNotMatch(transformed, samples.obsoleteCheckboxReferencePattern());
  assert.deepEqual([...transformed.matchAll(samples.checkboxPropertyPattern())].map((match) => match[1]), samples.expectedCheckboxProperties());
  const japanese = samples.japaneseDialogBodyPattern().exec(transformed)?.[0];
  assert.ok(japanese);
  assert.match(japanese, samples.japaneseAcceptanceConditionPattern());

  for (const [button, destination] of samples.buttonDestinationCases()) {
    const control = new RegExp(`<Control Id="${button}"[^>]*>([\\s\\S]*?)</Control>`, samples.controlPatternFlags).exec(transformed)?.[1];
    assert.ok(control);
    assert.deepEqual([...control.matchAll(samples.propertyResetPattern())].map((match) => [match[1], match[2]]), samples.expectedPropertyResetOrder());
    assert.ok(control.trimEnd().endsWith(`<Publish Event="NewDialog" Value="${destination}" Order="4">1</Publish>`));
  }

  for (const [language, dialog, property] of samples.languageDialogPropertyCases()) {
    assert.ok(transformed.includes(`<Publish Dialog="${dialog}" Control="Next" Property="OUSIA_LICENCE_ACCEPTED" Value="${installerReceipt(identity, language)}" Order="2">${property} = "1"</Publish>`));
    assert.ok(transformed.includes(`<Publish Dialog="${dialog}" Control="Next" Event="NewDialog" Value="InstallScopeDlg" Order="3"><![CDATA[${property} = "1"]]></Publish>`));
  }
  assert.match(transformed, samples.backNavigationPattern());
  assert.match(transformed, samples.requiredAcceptanceActionPattern());
  assert.ok(transformed.includes(installerReceipt(identity, samples.englishLanguage)));
  assert.ok(transformed.includes(installerReceipt(identity, samples.japaneseLanguage)));
  assert.throws(() => bindMsiLicence(samples.missingDialogDocument, paths, identity));
  assert.throws(() => bindMsiLicence(`${template}${template}`, paths, identity));

  const directory = mkdtempSync(join(tmpdir(), samples.temporaryScope));
  try {
    prepareLicenceResources();
    const project = join(directory, samples.projectFilename);
    writeFileSync(project, template);
    await msiProjectCreated(project);
    const result = readFileSync(project, "utf8");
    assert.ok(result.includes(absolute(LICENCE_RESOURCES.rtf.en)));
    assert.ok(result.includes(absolute(LICENCE_RESOURCES.rtf.ja)));
    assert.match(result, samples.scopeDialogPattern());
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.distribution.licence-nsis"), () => {
  const samples = testData.distributionLicenceNsis;
  const identity = licenceIdentity();
  const script = nsisLicenceInclude(identity, samples.agreementPaths());
  const pages = [...script.matchAll(samples.licensePagePattern())];
  const identifiers = pages.map((match) => match[1]);
  const documents = pages.map((match) => match[2]);

  assert.equal(identifiers.length, samples.licensePageCount);
  assert.equal(new Set(identifiers).size, identifiers.length);
  assert.deepEqual(documents.sort(), samples.expectedAgreementPaths());
  assert.doesNotMatch(script, samples.obsoleteLicensePagePattern());
  assert.ok(script.includes(samples.languageDialogCommand));
  assert.ok(script.includes(samples.receiptRegistryCommand));
  assert.ok(script.includes(installerReceipt(identity, samples.englishLanguage)));
  assert.ok(script.includes(installerReceipt(identity, samples.japaneseLanguage)));
  assert.doesNotMatch(script, samples.obsoleteNavigationPattern());
});

test(messages.logText("test.distribution.licence-appimage"), () => {
  const samples = testData.distributionLicenceAppimage;
  if (process.platform === "win32") return;
  const directory = mkdtempSync(join(tmpdir(), samples.temporaryScope));
  try {
    const identity = licenceIdentity();
    const resources = join(directory, samples.resourcesDirectory, samples.licensesDirectory);
    mkdirSync(resources, { recursive: true });
    for (const path of Object.values(LICENCE_RESOURCES.documents)) writeFileSync(join(directory, samples.resourcesDirectory, path), readFileSync(absolute(path)));

    const dialogs = join(directory, samples.dialogDirectory);
    mkdirSync(dialogs);
    const log = join(directory, samples.dialogLogFilename);
    const script = appImageLicenceScript(identity, dialogs);
    const receipt = join(directory, samples.applicationDirectory, LICENCE_RESOURCES.receipt.file);

    const run = (status, first = "en", second = "ja") => {
      const result = spawnSync(samples.shellExecutable, [samples.exitOnErrorArgument, samples.commandArgument, `${script}\nprintf 'launched'`], {
        encoding: "utf8",
        env: { ...process.env, APPDIR: directory, XDG_CONFIG_HOME: directory, OUSIA_TEST_LOG: log, APPIMAGE_SILENT_INSTALL: samples.silentInstallFlag, OUSIA_TEST_FIRST_LANGUAGE: first, OUSIA_TEST_SECOND_LANGUAGE: second, OUSIA_TEST_ACCEPT_DOCUMENT: join(directory, samples.resourcesDirectory, LICENCE_RESOURCES.documents[second]), XDIALOG_HIGH_DIALOG_COMPAT: samples.dialogCompatibilityFlag }
      });
      assert.ifError(result.error);
      assert.equal(result.status, status, result.stderr);
      assert.equal(result.stdout, status === 0 ? samples.launchedOutput : samples.blockedOutput, result.stderr);
      return result;
    };

    const missingDialog = run(samples.blockedExitStatus);
    assert.ok(missingDialog.stderr.includes(LICENCE_LABELS.en["ui.licence.installer.required"]), missingDialog.stderr);
    assert.equal(existsSync(receipt), false);

    const fixture = readFileSync(absolute(`${JAVASCRIPT_FIXTURE_ROOT}/distribution/bash/appimage-dialog.fixture.sh`));
    for (const backend of samples.backendCases()) {
      const tool = join(dialogs, backend);
      writeFileSync(tool, fixture);
      chmodSync(tool, samples.executablePermissions);

      for (const [first, second] of samples.languageSelectionCases()) {
        rmSync(receipt, { force: true });
        rmSync(log, { force: true });
        run(samples.successfulExitStatus, first, second);
        assert.equal(readFileSync(receipt, "utf8").trimEnd(), installerReceipt(identity, second));

        const presentations = readFileSync(log, "utf8").split(samples.selectionBoundaryPattern()).slice(samples.firstSelectionIndex);
        assert.equal(presentations.length, samples.selectionCount);
        for (const [index, language] of [first, second].entries()) {
          const labels = LICENCE_LABELS[language];
          const other = LICENCE_RESOURCES.documents[language === first ? second : first];
          const presentation = presentations[index];
          assert.ok(presentation.includes(join(directory, samples.resourcesDirectory, LICENCE_RESOURCES.documents[language])));
          assert.ok(!presentation.includes(join(directory, samples.resourcesDirectory, other)));
          assert.ok(presentation.includes(labels["ui.licence.title"]));
          assert.ok(presentation.includes(labels["ui.licence.accept"]));
          assert.ok(presentation.includes(labels["ui.licence.installer.back"]));
        }
      }
      rmSync(tool);
    }

    run(samples.successfulExitStatus);
    writeFileSync(receipt, samples.obsoleteReceipt);
    run(samples.blockedExitStatus);

    writeFileSync(receipt, installerReceipt(identity, samples.receiptLanguage));
    for (const document of Object.values(LICENCE_RESOURCES.documents)) {
      const path = join(directory, samples.resourcesDirectory, document);
      const original = readFileSync(path);
      writeFileSync(path, samples.modifiedAgreementText);
      run(samples.blockedExitStatus);
      rmSync(path);
      run(samples.blockedExitStatus);
      writeFileSync(path, original);
    }
    run(samples.successfulExitStatus);

    const anchor = samples.anchor;
    assert.ok(bindAppImageLicence(anchor, identity).indexOf(samples.checksumCommand) < bindAppImageLicence(anchor, identity).indexOf(samples.exitTrapCommand));
    assert.throws(() => bindAppImageLicence(samples.missingAnchorDocument, identity));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.distribution.licence-notices"), () => {
  const samples = testData.distributionLicenceNotices;
  const directory = mkdtempSync(join(tmpdir(), samples.temporaryScope));
  try {
    const path = samples.runtimePackagePath;
    const dependency = join(directory, path);
    const packages = { [path]: samples.runtimePackageMetadata(), "node_modules/optional": samples.optionalPackageMetadata(), "node_modules/development": samples.developmentPackageMetadata() };
    mkdirSync(dependency, { recursive: true });
    writeFileSync(join(dependency, samples.manifestFilename), JSON.stringify(samples.runtimePackageManifest()));
    assert.throws(() => collectRuntimeNotices(directory, packages));

    const original = Buffer.from(samples.licenseNoticeText);
    writeFileSync(join(dependency, samples.licenseFilename), original);
    assert.ok(collectRuntimeNotices(directory, packages).includes(original));
    assert.ok(collectRuntimeNotices(directory, packages).includes(Buffer.from(samples.expectedPackageIdentity)));
    assert.throws(() => collectRuntimeNotices(directory, { [path]: samples.incompatiblePackageMetadata() }));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
