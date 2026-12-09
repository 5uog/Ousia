/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { encodeAgreementRtf, prepareLicenceResources } from "../../../build/src/distribution/licensing/documents.mjs";
import { collectRuntimeNotices } from "../../../build/src/distribution/licensing/notices.mjs";
import msiProjectCreated, { bindMsiLicence } from "../../../build/src/distribution/licensing/msi.mjs";
import { LICENCE_RESOURCES } from "../../../build/config/licensing.mjs";
import { distribution } from "../../../build/src/distribution/distribution.mjs";
import { absolute } from "../../../repository/src/filesystem/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";

test(messages.logText("test.distribution.licence-documents"), () => {
  assert.equal(encodeAgreementRtf("A{\\}\n日😀"), "{\\rtf1\\ansi\\ansicpg1252\\uc1 A\\{\\\\\\}\\par\n\\u26085?\\u-10179?\\u-8704?}\n");

  prepareLicenceResources();
  const en = readFileSync(absolute("LICENSES/EULA.en.txt"), "utf8");
  const ja = readFileSync(absolute("LICENSES/EULA.ja.txt"), "utf8");
  const windows = distribution("win32", "x64").configuration;
  const mac = distribution("darwin", "arm64").configuration;
  const linux = distribution("linux", "x64").configuration;

  assert.equal(readFileSync(absolute(linux.appImage.license), "utf8"), `${en}\n${ja}`);
  assert.equal(readFileSync(absolute(windows.nsis.license), "utf8"), encodeAgreementRtf(`${en}\n${ja}`));
  assert.equal(readFileSync(absolute(mac.dmg.license.en_US), "utf8"), encodeAgreementRtf(en));
  assert.equal(readFileSync(absolute(mac.dmg.license.ja_JP), "utf8"), encodeAgreementRtf(ja));
  assert.equal(windows.nsis.oneClick, false);
  assert.equal(windows.msi.oneClick, false);
  assert.ok(windows.fileOptions.extraResources.some(({ from, to }) => from === "LICENSES/EULA.en.txt" && to === from));
  assert.ok(windows.fileOptions.extraResources.some(({ from, to }) => from === "LICENSES/EULA.ja.txt" && to === from));
});

test(messages.logText("test.distribution.licence-msi"), async () => {
  const template = `<Wix><Product><UIRef Id="WixUI_InstallDir"/><UI>
        <Publish Dialog="WelcomeDlg" Control="Next" Event="NewDialog" Value="InstallScopeDlg" Order="2">NOT Installed</Publish>
        <Publish Dialog="InstallScopeDlg" Control="Back" Event="NewDialog" Value="WelcomeDlg" Order="1">1</Publish>
        <Publish Dialog="VerifyReadyDlg" Control="Back" Event="NewDialog" Value="InstallScopeDlg" Order="2">NOT Installed</Publish>
      </UI><Feature Id="ProductFeature"/></Product></Wix>`;
  const transformed = bindMsiLicence(template, "C:\\A&B\\EULA.rtf");
  assert.match(transformed, /<WixVariable Id="WixUILicenseRtf" Value="C:\\A&amp;B\\EULA\.rtf"\/>/u);
  assert.match(transformed, /Dialog="LicenseAgreementDlg" Control="Next" Event="NewDialog" Value="InstallScopeDlg" Order="2">LicenseAccepted = "1"<\/Publish>/u);
  assert.doesNotMatch(transformed, /Dialog="WelcomeDlg" Control="Next" Event="NewDialog" Value="InstallScopeDlg"/u);
  assert.match(transformed, /Dialog="InstallScopeDlg" Control="Back" Event="NewDialog" Value="LicenseAgreementDlg"/u);
  assert.match(transformed, /<Feature Id="ProductFeature"\/>/u);
  assert.throws(() => bindMsiLicence("<Wix/>", "test.rtf"));
  assert.throws(() => bindMsiLicence(`${template}${template}`, "test.rtf"));

  const directory = mkdtempSync(join(tmpdir(), "ousia-msi-licence-"));
  try {
    prepareLicenceResources();
    const project = join(directory, "project.wxs");
    writeFileSync(project, template);
    await msiProjectCreated(project);
    const result = readFileSync(project, "utf8");
    assert.ok(result.includes(absolute(LICENCE_RESOURCES.rtf)));
    assert.match(result, /<DialogRef Id="InstallScopeDlg"\/>/u);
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
