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

test(messages.logText("test.distribution.licence-documents"), () => {
  assert.equal(encodeAgreementRtf("A{\\}\n日\u{20BB7}"), "{\\rtf1\\ansi\\ansicpg1252\\uc1 A\\{\\\\\\}\\par\n\\u26085?\\u-10174?\\u-8265?}\n");

  prepareLicenceResources();
  const en = readFileSync(absolute("LICENSES/EULA.en.txt"), "utf8");
  const ja = readFileSync(absolute("LICENSES/EULA.ja.txt"), "utf8");
  const windows = distribution("win32", "x64").configuration;
  const mac = distribution("darwin", "arm64").configuration;
  const linux = distribution("linux", "x64").configuration;

  assert.equal(linux.appImage.license, null);
  assert.equal(Object.hasOwn(windows.nsis, "license"), false);
  assert.equal(windows.nsis.include, LICENCE_RESOURCES.nsisInclude);
  assert.equal(readFileSync(absolute(LICENCE_RESOURCES.rtf.en), "utf8"), encodeAgreementRtf(en));
  assert.equal(readFileSync(absolute(LICENCE_RESOURCES.rtf.ja), "utf8"), encodeAgreementRtf(ja));
  assert.equal(mac.pkg.license, LICENCE_RESOURCES.rtf.en);
  assert.deepEqual(mac.pkg.productbuild, ["--resources", absolute(PKG_LICENCE.resources)]);
  assert.equal(mac.pkgDistributionCreated, PKG_LICENCE.hook);
  assert.equal(Object.hasOwn(mac, "dmg"), false);
  assert.equal(windows.nsis.oneClick, false);
  assert.equal(windows.msi.oneClick, false);
  prepareMsiLicence();
  assert.deepEqual(windows.msi.additionalLightArgs, ["-cultures:en-US", "-loc", absolute(MSI_LOCALIZATION.file)]);
  const localization = readFileSync(windows.msi.additionalLightArgs[2], "utf8");
  assert.match(localization, /<WixLocalization Culture="en-US" Codepage="932" xmlns="http:\/\/schemas\.microsoft\.com\/wix\/2006\/localization"\/>/u);
  assert.ok(windows.fileOptions.extraResources.some(({ from, to }) => from === "LICENSES/EULA.en.txt" && to === from));
  assert.ok(windows.fileOptions.extraResources.some(({ from, to }) => from === "LICENSES/EULA.ja.txt" && to === from));
});

test(messages.logText("test.distribution.licence-pkg"), async () => {
  prepareLicenceResources();
  preparePkgLicence();
  const root = absolute(PKG_LICENCE.resources);
  const directory = mkdtempSync(join(tmpdir(), "ousia-pkg-licence-"));

  try {
    const resources = join(directory, "Resources");
    cpSync(root, resources, { recursive: true });
    const english = readFileSync(absolute(LICENCE_RESOURCES.rtf.en));
    const japanese = readFileSync(absolute(LICENCE_RESOURCES.rtf.ja));
    const englishPath = join(resources, "en.lproj", "License.rtf");
    const japanesePath = join(resources, "ja.lproj", "License.rtf");
    const globalPath = join(resources, "License.rtf");

    assert.equal(english.equals(japanese), false);
    assert.ok(readFileSync(englishPath).equals(english));
    assert.ok(readFileSync(japanesePath).equals(japanese));
    assert.equal(existsSync(globalPath), false);

    const file = join(directory, "distribution.xml");
    const distribution = '<installer-gui-script minSpecVersion="2"><license file="/tmp/agreement-en.rtf"/><pkg-ref id="io.ousia.desktop">io.ousia.desktop.pkg</pkg-ref></installer-gui-script>';
    writeFileSync(file, distribution);
    await pkgDistributionCreated(file);
    const result = readFileSync(file, "utf8");
    assert.match(result, /<license\b[^>]*\bfile="License\.rtf"[^>]*\/>/u);
    assert.match(result, /<license\b[^>]*\bmime-type="text\/rtf"[^>]*\/>/u);
    assert.match(result, /<pkg-ref id="io\.ousia\.desktop">io\.ousia\.desktop\.pkg<\/pkg-ref>/u);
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

    assert.throws(() => verifyPkgLicenceResources(resources, result.replace('mime-type="text/rtf"', 'mime-type="text/plain"')));
    assert.throws(() => verifyPkgLicenceResources(resources, result.replace('file="License.rtf"', 'file="en.lproj/License.rtf"')));
    assert.throws(() => bindPkgLicence("<installer-gui-script/>"));
    assert.throws(() => bindPkgLicence('<license file="a"/><license file="b"/>'));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.distribution.licence-msi"), async () => {
  const template = readFileSync(absolute(`${JAVASCRIPT_FIXTURE_ROOT}/distribution/wix/msi.fixture.xml`), "utf8");
  const paths = { en: "C:\\A&B\\EULA.en.rtf", ja: "C:\\A&B\\EULA.ja.rtf" };
  const identity = licenceIdentity();
  const transformed = bindMsiLicence(template, paths, identity);

  assert.ok(transformed.includes('Value="C:\\A&amp;B\\EULA.en.rtf"'));
  assert.ok(transformed.includes('SourceFile="C:\\A&amp;B\\EULA.ja.rtf"'));
  assert.match(transformed, /<Dialog Id="OusiaLicenceLanguageDlg"/u);
  assert.match(transformed, /<Dialog Id="OusiaJapaneseLicenceDlg"/u);
  assert.doesNotMatch(transformed, /\bCheckBoxPropertyRef=/u);
  assert.deepEqual([...transformed.matchAll(/<Control\b[^>]*\bType="CheckBox"[^>]*\bCheckBoxValue="1" Property="([^"\n]+)"/gu)].map((match) => match[1]), ["OusiaJapaneseLicenceAccepted"]);
  const japanese = /<Dialog Id="OusiaJapaneseLicenceDlg"[\s\S]*?<\/Dialog>/u.exec(transformed)?.[0];
  assert.ok(japanese);
  assert.match(japanese, /<Condition Action="disable"><!\[CDATA\[OusiaJapaneseLicenceAccepted <> "1"\]\]><\/Condition>\s*<Condition Action="enable">OusiaJapaneseLicenceAccepted = "1"<\/Condition>/u);

  for (const [button, destination] of [
    ["English", "LicenseAgreementDlg"],
    ["Japanese", "OusiaJapaneseLicenceDlg"]
  ]) {
    const control = new RegExp(`<Control Id="${button}"[^>]*>([\\s\\S]*?)</Control>`, "u").exec(transformed)?.[1];
    assert.ok(control);
    assert.deepEqual([...control.matchAll(/<Publish Property="([^"]+)" Value="\{\}" Order="(\d+)">1<\/Publish>/gu)].map((match) => [match[1], match[2]]), [
      ["LicenseAccepted", "1"],
      ["OusiaJapaneseLicenceAccepted", "2"],
      ["OUSIA_LICENCE_ACCEPTED", "3"]
    ]);
    assert.ok(control.trimEnd().endsWith(`<Publish Event="NewDialog" Value="${destination}" Order="4">1</Publish>`));
  }

  for (const [language, dialog, property] of [
    ["en", "LicenseAgreementDlg", "LicenseAccepted"],
    ["ja", "OusiaJapaneseLicenceDlg", "OusiaJapaneseLicenceAccepted"]
  ]) {
    assert.ok(transformed.includes(`<Publish Dialog="${dialog}" Control="Next" Property="OUSIA_LICENCE_ACCEPTED" Value="${installerReceipt(identity, language)}" Order="2">${property} = "1"</Publish>`));
    assert.ok(transformed.includes(`<Publish Dialog="${dialog}" Control="Next" Event="NewDialog" Value="InstallScopeDlg" Order="3"><![CDATA[${property} = "1"]]></Publish>`));
  }
  assert.match(transformed, /Dialog="LicenseAgreementDlg" Control="Back" Event="NewDialog" Value="OusiaLicenceLanguageDlg"/u);
  assert.match(transformed, /Action="OusiaRequireLicence" Before="InstallInitialize"/u);
  assert.ok(transformed.includes(installerReceipt(identity, "en")));
  assert.ok(transformed.includes(installerReceipt(identity, "ja")));
  assert.throws(() => bindMsiLicence("<Wix/>", paths, identity));
  assert.throws(() => bindMsiLicence(`${template}${template}`, paths, identity));

  const directory = mkdtempSync(join(tmpdir(), "ousia-msi-licence-"));
  try {
    prepareLicenceResources();
    const project = join(directory, "project.wxs");
    writeFileSync(project, template);
    await msiProjectCreated(project);
    const result = readFileSync(project, "utf8");
    assert.ok(result.includes(absolute(LICENCE_RESOURCES.rtf.en)));
    assert.ok(result.includes(absolute(LICENCE_RESOURCES.rtf.ja)));
    assert.match(result, /<DialogRef Id="InstallScopeDlg"\/>/u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.distribution.licence-nsis"), () => {
  const identity = licenceIdentity();
  const script = nsisLicenceInclude(identity, { en: "en.rtf", ja: "ja.rtf" });
  const pages = [...script.matchAll(/^[ \t]*!insertmacro\s+MUI_SET\s+MUI_UNIQUEID\s+(\w+)\s*\r?\n[ \t]*!insertmacro\s+MUI_PAGEDECLARATION_LICENSE\s+"([^"\n]+)"/gmu)];
  const identifiers = pages.map((match) => match[1]);
  const documents = pages.map((match) => match[2]);

  assert.equal(identifiers.length, 2);
  assert.equal(new Set(identifiers).size, identifiers.length);
  assert.deepEqual(documents.sort(), ["en.rtf", "ja.rtf"]);
  assert.doesNotMatch(script, /^\s*!insertmacro MUI_PAGE_LICENSE\s/mu);
  assert.ok(script.includes("LangDLL::LangDialog"));
  assert.ok(script.includes("WriteRegStr HKCU"));
  assert.ok(script.includes(installerReceipt(identity, "en")));
  assert.ok(script.includes(installerReceipt(identity, "ja")));
  assert.doesNotMatch(script, /Page Down|isUpdated/u);
});

test(messages.logText("test.distribution.licence-appimage"), () => {
  if (process.platform === "win32") return;
  const directory = mkdtempSync(join(tmpdir(), "ousia appimage licence "));
  try {
    const identity = licenceIdentity();
    const resources = join(directory, "resources", "LICENSES");
    mkdirSync(resources, { recursive: true });
    for (const path of Object.values(LICENCE_RESOURCES.documents)) writeFileSync(join(directory, "resources", path), readFileSync(absolute(path)));

    const dialogs = join(directory, "dialogs");
    mkdirSync(dialogs);
    const log = join(directory, "dialog.log");
    const script = appImageLicenceScript(identity, dialogs);
    const receipt = join(directory, "Ousia", LICENCE_RESOURCES.receipt.file);

    const run = (status, first = "en", second = "ja") => {
      const result = spawnSync("bash", ["-e", "-c", `${script}\nprintf 'launched'`], {
        encoding: "utf8",
        env: { ...process.env, APPDIR: directory, XDG_CONFIG_HOME: directory, OUSIA_TEST_LOG: log, APPIMAGE_SILENT_INSTALL: "1", OUSIA_TEST_FIRST_LANGUAGE: first, OUSIA_TEST_SECOND_LANGUAGE: second, OUSIA_TEST_ACCEPT_DOCUMENT: join(directory, "resources", LICENCE_RESOURCES.documents[second]), XDIALOG_HIGH_DIALOG_COMPAT: "1" }
      });
      assert.ifError(result.error);
      assert.equal(result.status, status, result.stderr);
      assert.equal(result.stdout, status === 0 ? "launched" : "", result.stderr);
      return result;
    };

    const missingDialog = run(1);
    assert.ok(missingDialog.stderr.includes(LICENCE_LABELS.en["ui.licence.installer.required"]), missingDialog.stderr);
    assert.equal(existsSync(receipt), false);

    const fixture = readFileSync(absolute(`${JAVASCRIPT_FIXTURE_ROOT}/distribution/bash/appimage-dialog.fixture.sh`));
    for (const backend of ["zenity", "kdialog", "Xdialog"]) {
      const tool = join(dialogs, backend);
      writeFileSync(tool, fixture);
      chmodSync(tool, 0o755);

      for (const [first, second] of [
        ["en", "ja"],
        ["ja", "en"]
      ]) {
        rmSync(receipt, { force: true });
        rmSync(log, { force: true });
        run(0, first, second);
        assert.equal(readFileSync(receipt, "utf8").trimEnd(), installerReceipt(identity, second));

        const presentations = readFileSync(log, "utf8").split(/^selection\n/mu).slice(1);
        assert.equal(presentations.length, 2);
        for (const [index, language] of [first, second].entries()) {
          const labels = LICENCE_LABELS[language];
          const other = LICENCE_RESOURCES.documents[language === first ? second : first];
          const presentation = presentations[index];
          assert.ok(presentation.includes(join(directory, "resources", LICENCE_RESOURCES.documents[language])));
          assert.ok(!presentation.includes(join(directory, "resources", other)));
          assert.ok(presentation.includes(labels["ui.licence.title"]));
          assert.ok(presentation.includes(labels["ui.licence.accept"]));
          assert.ok(presentation.includes(labels["ui.licence.installer.back"]));
        }
      }
      rmSync(tool);
    }

    run(0);
    writeFileSync(receipt, "old-revision");
    run(1);

    writeFileSync(receipt, installerReceipt(identity, "ja"));
    for (const document of Object.values(LICENCE_RESOURCES.documents)) {
      const path = join(directory, "resources", document);
      const original = readFileSync(path);
      writeFileSync(path, "modified");
      run(1);
      rmSync(path);
      run(1);
      writeFileSync(path, original);
    }
    run(0);

    const anchor = 'if [ -z "$APPIMAGE_EXIT_AFTER_INSTALL" ] ; then\n  trap atexit EXIT\nfi';
    assert.ok(bindAppImageLicence(anchor, identity).indexOf("sha256sum") < bindAppImageLicence(anchor, identity).indexOf("trap atexit"));
    assert.throws(() => bindAppImageLicence("", identity));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.distribution.licence-notices"), () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-licence-notices-"));
  try {
    const path = "node_modules/example";
    const dependency = join(directory, path);
    const packages = {
      [path]: { version: "1.2.3" },
      "node_modules/optional": { version: "1.0.0", optional: true },
      "node_modules/development": { version: "2.0.0", dev: true }
    };
    mkdirSync(dependency, { recursive: true });
    writeFileSync(join(dependency, "package.json"), JSON.stringify({ name: "example", version: "1.2.3" }));
    assert.throws(() => collectRuntimeNotices(directory, packages));

    const original = Buffer.from("Copyright © Example\nPermission notice\n");
    writeFileSync(join(dependency, "LICENSE"), original);
    assert.ok(collectRuntimeNotices(directory, packages).includes(original));
    assert.ok(collectRuntimeNotices(directory, packages).includes(Buffer.from("example@1.2.3")));
    assert.throws(() => collectRuntimeNotices(directory, {
      [path]: { version: "2.0.0" }
    }));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
