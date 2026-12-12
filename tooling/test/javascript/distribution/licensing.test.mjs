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
  assert.equal(encodeAgreementRtf(samples.encodeAgreementRtf), samples.expectedEncodeAgreementRtf);

  prepareLicenceResources();
  const en = readFileSync(absolute(samples.absolute), "utf8");
  const ja = readFileSync(absolute(samples.absoluteEULAJaTxt), "utf8");
  const windows = distribution(samples.distribution, samples.distributionSecond).configuration;
  const mac = distribution(samples.distributionDarwin, samples.distributionSecondArm64).configuration;
  const linux = distribution(samples.distributionLinux, samples.distributionSecond).configuration;

  assert.equal(linux.appImage.license, null);
  assert.equal(Object.hasOwn(windows.nsis, samples.hasOwnSecond), false);
  assert.equal(windows.nsis.include, LICENCE_RESOURCES.nsisInclude);
  assert.equal(readFileSync(absolute(LICENCE_RESOURCES.rtf.en), "utf8"), encodeAgreementRtf(en));
  assert.equal(readFileSync(absolute(LICENCE_RESOURCES.rtf.ja), "utf8"), encodeAgreementRtf(ja));
  assert.equal(mac.pkg.license, LICENCE_RESOURCES.rtf.en);
  assert.deepEqual(mac.pkg.productbuild, [samples.expectedProductbuild, absolute(PKG_LICENCE.resources)]);
  assert.equal(mac.pkgDistributionCreated, PKG_LICENCE.hook);
  assert.equal(Object.hasOwn(mac, samples.hasOwnSecondDmg), false);
  assert.equal(windows.nsis.oneClick, false);
  assert.equal(windows.msi.oneClick, false);
  prepareMsiLicence();
  assert.deepEqual(windows.msi.additionalLightArgs, [samples.expectedAdditionalLightArgs, samples.expectedAdditionalLightArgsLoc, absolute(MSI_LOCALIZATION.file)]);
  const localization = readFileSync(windows.msi.additionalLightArgs[2], "utf8");
  assert.match(localization, samples.expectedLocalization());
  assert.ok(windows.fileOptions.extraResources.some(({ from, to }) => from === "LICENSES/EULA.en.txt" && to === from));
  assert.ok(windows.fileOptions.extraResources.some(({ from, to }) => from === "LICENSES/EULA.ja.txt" && to === from));
});

test(messages.logText("test.distribution.licence-pkg"), async () => {
  const samples = testData.distributionLicencePkg;
  prepareLicenceResources();
  preparePkgLicence();
  const root = absolute(PKG_LICENCE.resources);
  const directory = mkdtempSync(join(tmpdir(), samples.joinSecond));

  try {
    const resources = join(directory, samples.joinSecondResources);
    cpSync(root, resources, { recursive: true });
    const english = readFileSync(absolute(LICENCE_RESOURCES.rtf.en));
    const japanese = readFileSync(absolute(LICENCE_RESOURCES.rtf.ja));
    const englishPath = join(resources, samples.joinSecondEnLproj, samples.joinThird);
    const japanesePath = join(resources, samples.joinSecondJaLproj, samples.joinThird);
    const globalPath = join(resources, samples.joinSecondLicenseRtf);

    assert.equal(english.equals(japanese), false);
    assert.ok(readFileSync(englishPath).equals(english));
    assert.ok(readFileSync(japanesePath).equals(japanese));
    assert.equal(existsSync(globalPath), false);

    const file = join(directory, samples.joinSecondDistributionXml);
    const distribution = samples.distribution;
    writeFileSync(file, distribution);
    await pkgDistributionCreated(file);
    const result = readFileSync(file, "utf8");
    assert.match(result, samples.expectedResult());
    assert.match(result, samples.expectedResult2());
    assert.match(result, samples.expectedResult3());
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

    assert.throws(() => verifyPkgLicenceResources(resources, result.replace(samples.replace, samples.replaceSecond)));
    assert.throws(() => verifyPkgLicenceResources(resources, result.replace(samples.replace2, samples.replaceSecond2)));
    assert.throws(() => bindPkgLicence(samples.bindPkgLicence));
    assert.throws(() => bindPkgLicence(samples.bindPkgLicence2));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.distribution.licence-msi"), async () => {
  const samples = testData.distributionLicenceMsi;
  const template = readFileSync(absolute(`${JAVASCRIPT_FIXTURE_ROOT}/distribution/wix/msi.fixture.xml`), "utf8");
  const paths = samples.paths();
  const identity = licenceIdentity();
  const transformed = bindMsiLicence(template, paths, identity);

  assert.ok(transformed.includes(samples.includes));
  assert.ok(transformed.includes(samples.includes2));
  assert.match(transformed, samples.expectedTransformed());
  assert.match(transformed, samples.expectedTransformed2());
  assert.doesNotMatch(transformed, samples.expectedTransformed3());
  assert.deepEqual([...transformed.matchAll(samples.matchAll())].map((match) => match[1]), samples.expectedMap());
  const japanese = samples.exec().exec(transformed)?.[0];
  assert.ok(japanese);
  assert.match(japanese, samples.expectedJapanese());

  for (const [button, destination] of samples.buttonDestinationCases()) {
    const control = new RegExp(`<Control Id="${button}"[^>]*>([\\s\\S]*?)</Control>`, samples.regExpSecond).exec(transformed)?.[1];
    assert.ok(control);
    assert.deepEqual([...control.matchAll(samples.matchAll2())].map((match) => [match[1], match[2]]), samples.expectedMap2());
    assert.ok(control.trimEnd().endsWith(`<Publish Event="NewDialog" Value="${destination}" Order="4">1</Publish>`));
  }

  for (const [language, dialog, property] of samples.languageDialogPropertyCases()) {
    assert.ok(transformed.includes(`<Publish Dialog="${dialog}" Control="Next" Property="OUSIA_LICENCE_ACCEPTED" Value="${installerReceipt(identity, language)}" Order="2">${property} = "1"</Publish>`));
    assert.ok(transformed.includes(`<Publish Dialog="${dialog}" Control="Next" Event="NewDialog" Value="InstallScopeDlg" Order="3"><![CDATA[${property} = "1"]]></Publish>`));
  }
  assert.match(transformed, samples.expectedTransformed4());
  assert.match(transformed, samples.expectedTransformed5());
  assert.ok(transformed.includes(installerReceipt(identity, samples.installerReceiptSecond)));
  assert.ok(transformed.includes(installerReceipt(identity, samples.installerReceiptSecondJa)));
  assert.throws(() => bindMsiLicence(samples.bindMsiLicence, paths, identity));
  assert.throws(() => bindMsiLicence(`${template}${template}`, paths, identity));

  const directory = mkdtempSync(join(tmpdir(), samples.joinSecond));
  try {
    prepareLicenceResources();
    const project = join(directory, samples.joinSecondProjectWxs);
    writeFileSync(project, template);
    await msiProjectCreated(project);
    const result = readFileSync(project, "utf8");
    assert.ok(result.includes(absolute(LICENCE_RESOURCES.rtf.en)));
    assert.ok(result.includes(absolute(LICENCE_RESOURCES.rtf.ja)));
    assert.match(result, samples.expectedResult());
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.distribution.licence-nsis"), () => {
  const samples = testData.distributionLicenceNsis;
  const identity = licenceIdentity();
  const script = nsisLicenceInclude(identity, samples.nsisLicenceIncludeSecond());
  const pages = [...script.matchAll(samples.matchAll())];
  const identifiers = pages.map((match) => match[1]);
  const documents = pages.map((match) => match[2]);

  assert.equal(identifiers.length, samples.expectedLength);
  assert.equal(new Set(identifiers).size, identifiers.length);
  assert.deepEqual(documents.sort(), samples.expectedSort());
  assert.doesNotMatch(script, samples.expectedScript());
  assert.ok(script.includes(samples.includes));
  assert.ok(script.includes(samples.includesWriteRegStrHKCU));
  assert.ok(script.includes(installerReceipt(identity, samples.installerReceiptSecond)));
  assert.ok(script.includes(installerReceipt(identity, samples.installerReceiptSecondJa)));
  assert.doesNotMatch(script, samples.expectedScript2());
});

test(messages.logText("test.distribution.licence-appimage"), () => {
  const samples = testData.distributionLicenceAppimage;
  if (process.platform === "win32") return;
  const directory = mkdtempSync(join(tmpdir(), samples.joinSecond));
  try {
    const identity = licenceIdentity();
    const resources = join(directory, samples.joinSecondResources, samples.joinThird);
    mkdirSync(resources, { recursive: true });
    for (const path of Object.values(LICENCE_RESOURCES.documents)) writeFileSync(join(directory, samples.joinSecondResources, path), readFileSync(absolute(path)));

    const dialogs = join(directory, samples.joinSecondDialogs);
    mkdirSync(dialogs);
    const log = join(directory, samples.joinSecondDialogLog);
    const script = appImageLicenceScript(identity, dialogs);
    const receipt = join(directory, samples.joinSecondOusia, LICENCE_RESOURCES.receipt.file);

    const run = (status, first = "en", second = "ja") => {
      const result = spawnSync(samples.spawnSync, [samples.spawnSyncSecond, samples.spawnSyncSecondC, `${script}\nprintf 'launched'`], {
        encoding: "utf8",
        env: { ...process.env, APPDIR: directory, XDG_CONFIG_HOME: directory, OUSIA_TEST_LOG: log, APPIMAGE_SILENT_INSTALL: samples.aPPIMAGESILENTINSTALL, OUSIA_TEST_FIRST_LANGUAGE: first, OUSIA_TEST_SECOND_LANGUAGE: second, OUSIA_TEST_ACCEPT_DOCUMENT: join(directory, samples.joinSecondResources, LICENCE_RESOURCES.documents[second]), XDIALOG_HIGH_DIALOG_COMPAT: samples.xDIALOGHIGHDIALOGCOMPAT }
      });
      assert.ifError(result.error);
      assert.equal(result.status, status, result.stderr);
      assert.equal(result.stdout, status === 0 ? samples.expectedStdout : samples.expectedStdoutEmpty, result.stderr);
      return result;
    };

    const missingDialog = run(samples.run);
    assert.ok(missingDialog.stderr.includes(LICENCE_LABELS.en["ui.licence.installer.required"]), missingDialog.stderr);
    assert.equal(existsSync(receipt), false);

    const fixture = readFileSync(absolute(`${JAVASCRIPT_FIXTURE_ROOT}/distribution/bash/appimage-dialog.fixture.sh`));
    for (const backend of samples.backendCases()) {
      const tool = join(dialogs, backend);
      writeFileSync(tool, fixture);
      chmodSync(tool, samples.chmodSyncSecond);

      for (const [first, second] of samples.firstSecondCases()) {
        rmSync(receipt, { force: true });
        rmSync(log, { force: true });
        run(samples.runValue0, first, second);
        assert.equal(readFileSync(receipt, "utf8").trimEnd(), installerReceipt(identity, second));

        const presentations = readFileSync(log, "utf8").split(samples.split()).slice(samples.slice);
        assert.equal(presentations.length, samples.expectedLength);
        for (const [index, language] of [first, second].entries()) {
          const labels = LICENCE_LABELS[language];
          const other = LICENCE_RESOURCES.documents[language === first ? second : first];
          const presentation = presentations[index];
          assert.ok(presentation.includes(join(directory, samples.joinSecondResources, LICENCE_RESOURCES.documents[language])));
          assert.ok(!presentation.includes(join(directory, samples.joinSecondResources, other)));
          assert.ok(presentation.includes(labels["ui.licence.title"]));
          assert.ok(presentation.includes(labels["ui.licence.accept"]));
          assert.ok(presentation.includes(labels["ui.licence.installer.back"]));
        }
      }
      rmSync(tool);
    }

    run(samples.runValue0);
    writeFileSync(receipt, samples.writeFileSyncSecond);
    run(samples.run);

    writeFileSync(receipt, installerReceipt(identity, samples.installerReceiptSecond));
    for (const document of Object.values(LICENCE_RESOURCES.documents)) {
      const path = join(directory, samples.joinSecondResources, document);
      const original = readFileSync(path);
      writeFileSync(path, samples.writeFileSyncSecondModified);
      run(samples.run);
      rmSync(path);
      run(samples.run);
      writeFileSync(path, original);
    }
    run(samples.runValue0);

    const anchor = samples.anchor;
    assert.ok(bindAppImageLicence(anchor, identity).indexOf(samples.indexOf) < bindAppImageLicence(anchor, identity).indexOf(samples.indexOfTrapAtexit));
    assert.throws(() => bindAppImageLicence(samples.bindAppImageLicence, identity));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.distribution.licence-notices"), () => {
  const samples = testData.distributionLicenceNotices;
  const directory = mkdtempSync(join(tmpdir(), samples.joinSecond));
  try {
    const path = samples.path;
    const dependency = join(directory, path);
    const packages = { [path]: samples.pathVersion(), "node_modules/optional": samples.nodeModulesOptional(), "node_modules/development": samples.nodeModulesDevelopment() };
    mkdirSync(dependency, { recursive: true });
    writeFileSync(join(dependency, samples.joinSecondPackageJson), JSON.stringify(samples.stringify()));
    assert.throws(() => collectRuntimeNotices(directory, packages));

    const original = Buffer.from(samples.from);
    writeFileSync(join(dependency, samples.joinSecondLICENSE), original);
    assert.ok(collectRuntimeNotices(directory, packages).includes(original));
    assert.ok(collectRuntimeNotices(directory, packages).includes(Buffer.from(samples.from2)));
    assert.throws(() => collectRuntimeNotices(directory, { [path]: samples.path2() }));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
