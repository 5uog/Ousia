/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { test } from "node:test";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, mkdirSync, cpSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { compileFunction } from "node:vm";
import ts from "typescript";
import messages from "../../../messages/src/catalog.cjs";
import { requirePath } from "../../../repository/src/filesystem/paths.mjs";
import { compileSources } from "../fixtures/compile.fixture.mjs";
import { compilerOptions } from "../fixtures/config/compilation.fixture.mjs";
import { updatesCases as testData } from "../fixtures/settings/updates.fixture.mjs";

const root = compileSources(testData.setup.compileSources());
const load = createRequire(import.meta.url);
const { openStorage } = load(join(root, "src/storage/entry.js"));
const { ApplicationFailure } = /** @type {typeof import("../../../../src/config/shared/messages/failure.js")} */ (load(join(root, "src/config/shared/messages/failure.js")));
const { selectRelease, compareProductVersions, RELEASE_WEB, artifactNames } = load(join(root, "src/config/settings/updates/release.js"));
const { listReleases, ReleaseRequestFailure } = /** @type {typeof import("../../../../src/app/startup/updates/acquisition/github.js")} */ (load(join(root, "src/app/startup/updates/acquisition/github.js")));
const { downloadAsset } = load(join(root, "src/app/startup/updates/acquisition/download.js"));
const { cachedAsset, updateCacheDirectory, pruneUpdateCache, removeLegacyDownloads } = load(join(root, "src/app/startup/updates/acquisition/cache.js"));
const { createReleaseNotes } = load(join(root, "src/app/startup/updates/notes.js"));
const fixtureDigest = testData.setup.fixtureDigest;

function updateRelease(version, arch = "x64") {
  const name = `Ousia-${version}-Windows-${arch}.exe`;
  return {
    tag_name: `v${version}`,
    draft: testData.setup.draft,
    prerelease: version.includes(testData.setup.includes),
    assets: [
      { name, state: testData.setup.state, size: testData.setup.size, digest: `sha256:${fixtureDigest}`, browser_download_url: `${RELEASE_WEB}/download/v${version}/${name}` }
    ]
  };
}

test(messages.logText("test.settings.update-selection"), () => {
  const samples = testData.settingsUpdateSelection;
  const releases = [
    updateRelease(samples.updateRelease),
    updateRelease(samples.updateReleaseValue011Rc414),
    updateRelease(samples.updateReleaseValue011Rc415, samples.updateReleaseSecond),
    { ...updateRelease(samples.updateReleaseValue011Rc5), draft: samples.draft },
    updateRelease(samples.updateReleaseValue010)
  ];

  assert.equal(compareProductVersions(samples.compareProductVersions, samples.compareProductVersionsSecond), 1);
  assert.equal(selectRelease(releases, samples.selectReleaseSecond, samples.selectReleaseThird, samples.selectReleaseFourth, samples.selectReleaseFifth)?.version, samples.expectedVersion);
  assert.equal(selectRelease(releases, samples.selectReleaseSecond, samples.selectReleaseThirdStable, samples.selectReleaseFourth, samples.selectReleaseFifth), null);
  assert.equal(selectRelease([...releases, updateRelease(samples.updateReleaseValue011)], samples.selectReleaseSecond, samples.selectReleaseThirdStable, samples.selectReleaseFourth, samples.selectReleaseFifth)?.version, samples.expectedVersionValue011);
  assert.equal(selectRelease(releases, samples.selectReleaseSecondValue011Rc414, samples.selectReleaseThird, samples.selectReleaseFourth, samples.selectReleaseFifth), null);

  const mixed = [...releases, updateRelease(samples.updateReleaseValue011)];
  assert.equal(selectRelease(mixed, samples.selectReleaseSecond, samples.selectReleaseThird, samples.selectReleaseFourth, samples.selectReleaseFifth)?.version, samples.expectedVersion);
  assert.equal(selectRelease(mixed, samples.selectReleaseSecond, samples.selectReleaseThirdAll, samples.selectReleaseFourth, samples.selectReleaseFifth)?.version, samples.expectedVersionValue011);
  assert.equal(selectRelease([...mixed, updateRelease(samples.updateReleaseValue012Rc1)], samples.selectReleaseSecond, samples.selectReleaseThirdAll, samples.selectReleaseFourth, samples.selectReleaseFifth)?.version, samples.expectedVersionValue012Rc1);
  assert.equal(selectRelease([updateRelease(samples.updateReleaseValue011)], samples.selectReleaseSecond, samples.selectReleaseThird, samples.selectReleaseFourth, samples.selectReleaseFifth), null);
  assert.equal(selectRelease(mixed, samples.selectReleaseSecondValue011, samples.selectReleaseThirdAll, samples.selectReleaseFourth, samples.selectReleaseFifth), null);

  assert.ok(compareProductVersions(samples.compareProductVersionsValue011Rc53, samples.compareProductVersionsSecondValue011Rc52) > 0);
  assert.equal(selectRelease([updateRelease(samples.updateReleaseValue011Rc53)], samples.selectReleaseSecondValue011Rc52, samples.selectReleaseThirdAll, samples.selectReleaseFourth, samples.selectReleaseFifth)?.version, samples.expectedVersionValue011Rc53);
  assert.equal(compareProductVersions(samples.compareProductVersionsValue011Rc5, samples.compareProductVersionsSecondValue011Rc413), 1);
  assert.ok(compareProductVersions(samples.compareProductVersionsValue011Rc51, samples.compareProductVersionsSecondValue011Rc5) > 0);

  assert.ok(compareProductVersions(samples.compareProductVersionsValue011Rc52, samples.compareProductVersionsSecondValue011Rc51) > 0);
  assert.equal(selectRelease([updateRelease(samples.updateReleaseValue011Rc52)], samples.selectReleaseSecondValue011Rc51, samples.selectReleaseThird, samples.selectReleaseFourth, samples.selectReleaseFifth)?.version, samples.expectedVersionValue011Rc52);
  assert.equal(selectRelease([updateRelease(samples.updateReleaseValue011Rc51)], samples.selectReleaseSecondValue011Rc5, samples.selectReleaseThird, samples.selectReleaseFourth, samples.selectReleaseFifth)?.version, samples.expectedVersionValue011Rc51);
  assert.equal(selectRelease([updateRelease(samples.updateReleaseValue011Rc51)], samples.selectReleaseSecondValue011Rc5, samples.selectReleaseThirdStable, samples.selectReleaseFourth, samples.selectReleaseFifth), null);

  assert.equal(selectRelease([...releases.filter((release) => !release.draft), updateRelease(samples.updateReleaseValue011Rc5)], samples.selectReleaseSecond, samples.selectReleaseThird, samples.selectReleaseFourth, samples.selectReleaseFifth)?.version, samples.expectedVersionValue011Rc5);
  assert.equal(selectRelease([...releases, updateRelease(samples.updateReleaseValue011Rc5)], samples.selectReleaseSecondValue011Rc5, samples.selectReleaseThird, samples.selectReleaseFourth, samples.selectReleaseFifth), null);
});

test(messages.logText("test.settings.update-discovery"), async () => {
  const samples = testData.settingsUpdateDiscovery;
  const pages = [];
  const releases = await listReleases(async (url) => {
    pages.push(url.searchParams.get(samples.get));
    return Response.json([pages.length], { headers: pages.length === 1 ? samples.headers() : samples.headers2() });
  }, new AbortController().signal);

  assert.deepEqual(pages, samples.expectedPages());
  assert.deepEqual(releases, samples.expectedReleases());

  await assert.rejects(listReleases(async () => new Response(samples.response, samples.responseSecond()), new AbortController().signal), (error) => error instanceof ReleaseRequestFailure && error.retryAt !== null && error.retryAt >= Date.now() + 3599000);
});

test(messages.logText("test.settings.update-acquisition"), async () => {
  const samples = testData.settingsUpdateAcquisition;
  const directory = mkdtempSync(join(tmpdir(), samples.joinSecond));
  try {
    const asset = selectRelease([updateRelease(samples.updateRelease)], samples.selectReleaseSecond, samples.selectReleaseThird, samples.selectReleaseFourth, samples.selectReleaseFifth).assets[0];
    const signal = new AbortController().signal;

    const path = await downloadAsset(async () => new Response(samples.response), asset, directory, signal, () => {}, () => {});
    assert.equal(readFileSync(path, "utf8"), samples.expectedReadFileSync);

    await assert.rejects(downloadAsset(async () => new Response(samples.responseAbd), asset, directory, signal, () => {}, () => {}));
    await assert.rejects(downloadAsset(async () => new Response(samples.responseNull, samples.responseSecond()), asset, directory, signal, () => {}, () => {}));

    const controller = new AbortController();
    controller.abort();
    await assert.rejects(downloadAsset(async () => new Response(samples.response), asset, directory, controller.signal, () => {}, () => {}));
    assert.equal(readdirSync(directory).length, 1);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-notes-acknowledgement"), () => {
  const samples = testData.settingsUpdateNotesAcknowledgement;
  let recorded = samples.recorded;
  const notes = createReleaseNotes({
    read: () => recorded,
    write: (_, version) => {
      recorded = version;
    }
  }, samples.createReleaseNotesSecond, () => samples.createReleaseNotesThird);

  assert.equal(notes.startup(samples.startup).version, samples.expectedVersion);
  notes.markSeen();
  assert.equal(notes.startup(samples.startup), null);

  recorded = samples.recorded;
  assert.equal(notes.startup(samples.startupDisabled), null);
  assert.equal(recorded, samples.expectedRecorded);
});

test(messages.logText("test.settings.update-notes-document"), () => {
  const samples = testData.settingsUpdateNotesDocument;
  const { releaseNotesDocument, releaseNotesPath } = load(join(root, "src/config/settings/updates/release.js"));
  const title = samples.title;
  const body = samples.body;

  assert.equal(releaseNotesPath(samples.releaseNotesPath), samples.expectedReleaseNotesPath);
  assert.deepEqual(releaseNotesDocument(`# ${title}\r\n${body}`), { title, body });
  assert.deepEqual(releaseNotesDocument(`# ${title}`), { title, body: samples.bodyEmpty });

  let recorded = samples.recorded;
  const notes = createReleaseNotes({
    read: () => recorded,
    write: (_, version) => {
      recorded = version;
    }
  }, samples.createReleaseNotesSecond, () => `# ${title}\r\n${body}`);

  assert.deepEqual(notes.startup(samples.startup), notes.current());
  assert.deepEqual(releaseNotesDocument(notes.current().body), { title, body });
  notes.markSeen();
  assert.equal(recorded, samples.expectedRecorded);
  assert.equal(notes.startup(samples.startup), null);
});

test(messages.logText("test.settings.update-notes-rendering"), async () => {
  const samples = testData.settingsUpdateNotesRendering;
  const source = readFileSync(requirePath("src/ui/components/overlays/release-notes.tsx"), "utf8");
  const jsxCompilerOptions = { ...compilerOptions, jsx: ts.JsxEmit.ReactJSX };
  const { outputText } = ts.transpileModule(source, { compilerOptions: jsxCompilerOptions });

  const imports = { "../../../config/settings/updates/release": load(join(root, "src/config/settings/updates/release.js")), micromark: await import("micromark") };
  const moduleExports = samples.moduleExports();
  compileFunction(outputText, samples.compileFunctionSecond())(moduleExports, (name) => Object.hasOwn(imports, name) ? imports[name] : load(name));

  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");

  const version = samples.version;
  const title = `[v${version}] Fixture`;
  const body = [`# ${title}`, samples.join, samples.join2, samples.join, samples.join3, samples.join4, samples.join, samples.joinValue1Numbered, samples.join, samples.join5, samples.join, samples.join6].join(samples.join7);
  const props = {
    notes: { version, body },
    text: ({ id }) => id,
    acknowledge: () => {}
  };

  const html = renderToStaticMarkup(createElement(moduleExports.ReleaseNotesDialog, props));

  assert.match(html, samples.expectedHtml());
  assert.match(html, samples.expectedHtml2());
  assert.equal(html.split(title).length, samples.expectedLength);
  assert.doesNotMatch(html, samples.expectedHtml3());
  assert.match(html, samples.expectedHtml4());
  assert.match(html, samples.expectedHtml5());
  assert.match(html, samples.expectedHtml6());
  assert.match(html, samples.expectedHtml7());
  assert.doesNotMatch(html, samples.expectedHtml8());
  assert.match(html, samples.expectedHtml9());
});

const { restoreBackup } = load(join(root, "src/storage/entry.js"));
const { STORAGE_PATHS, SETTING_KEYS } = load(join(root, "src/config/storage/paths.js"));
const { UPDATE_PREFERENCES, DEFAULT_UPDATE_PREFERENCES } = load(join(root, "src/config/settings/updates/preferences.js"));
const { createUpdateInstaller } = load(join(root, "src/app/startup/updates/installation/installer.js"));
const { createUpdateService } = load(join(root, "src/app/startup/updates/service.js"));
const { verifyReleaseSignature } = load(join(root, "src/app/startup/updates/installation/authenticity.js"));
const { RELEASE_SOURCE, RELEASE_API } = load(join(root, "src/config/settings/updates/release.js"));

test(messages.logText("test.settings.update-backup"), () => {
  const samples = testData.settingsUpdateBackup;
  const directory = mkdtempSync(join(tmpdir(), samples.joinSecond));
  const source = join(directory, samples.joinSecondSource);
  mkdirSync(source);
  const storage = openStorage(source);
  try {
    const record = storage.files.commit({ kind: samples.kind, origin: samples.origin, data: Buffer.from(samples.from) });
    storage.settings.writeWithFiles(samples.writeWithFiles, samples.writeWithFilesSecond(), new Map([
      [samples.map, record.id]
    ]));
    const snapshot = storage.backup();
    storage.settings.write(samples.write, samples.writeSecond());
    const restored = restoreBackup(snapshot, directory);
    const recovered = openStorage(restored);
    try {
      assert.deepEqual(recovered.settings.read(samples.read), samples.expectedRead());
      assert.equal(recovered.settings.references(samples.references).get(samples.get), record.id);
      assert.equal(recovered.files.read(record.id).toString(), samples.expectedToString);
      assert.equal(recovered.fileRoot(), join(restored, STORAGE_PATHS.files));
      assert.deepEqual(storage.settings.read(samples.read), samples.expectedReadSaved());
    } finally {
      recovered.close();
    }
    writeFileSync(join(snapshot, STORAGE_PATHS.files, record.relative_path), samples.writeFileSyncSecond);
    assert.throws(() => restoreBackup(snapshot, directory));
    assert.deepEqual(storage.settings.read(samples.read), samples.expectedReadSaved());
    writeFileSync(join(storage.fileRoot(), record.relative_path), samples.writeFileSyncSecond);
    assert.throws(() => storage.backup());
  } finally {
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-preferences-migration"), () => {
  const samples = testData.settingsUpdatePreferencesMigration;
  const directory = mkdtempSync(join(tmpdir(), samples.joinSecond));
  const storage = openStorage(directory);
  try {
    const { backupBeforeUpdate, applyTiming, automaticInstall, ...fields } = DEFAULT_UPDATE_PREFERENCES;
    const previous = { ...fields, automaticDownload: automaticInstall };
    storage.settings.write(SETTING_KEYS.updatePreferences, {
      version: samples.version,
      revision: samples.revision,
      value: { ...previous, channel: samples.channel, automaticCheck: samples.automaticCheck }
    });
    const migrated = storage.settings.readVersioned(UPDATE_PREFERENCES);
    assert.equal(migrated.revision, samples.expectedRevision);
    assert.equal(migrated.value.automaticCheck, true);
    assert.equal(migrated.version, samples.expectedVersion);
    assert.equal(migrated.value.channel, samples.expectedChannel);
    assert.equal(migrated.value.backupBeforeUpdate, backupBeforeUpdate);
    assert.equal(migrated.value.applyTiming, samples.expectedApplyTiming);
    storage.settings.writeVersioned(UPDATE_PREFERENCES, migrated.revision, { ...migrated.value, backupBeforeUpdate: samples.backupBeforeUpdate, applyTiming: samples.applyTiming });
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.applyTiming, samples.expectedApplyTimingRestart);
    storage.settings.write(SETTING_KEYS.updatePreferences, {
      version: samples.versionValue2,
      revision: samples.revisionValue9,
      value: { ...previous, channel: samples.channelStable, backupBeforeUpdate: samples.backupBeforeUpdate }
    });
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.backupBeforeUpdate, false);
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.applyTiming, samples.expectedApplyTiming);
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.channel, samples.expectedChannelStable);
    const legacy = { ...previous, backupBeforeUpdate, applyTiming, channel: samples.channel, deferredVersion: samples.deferredVersion, interval: samples.interval, automaticCheck: samples.automaticCheck };
    storage.settings.write(SETTING_KEYS.updatePreferences, { version: samples.versionValue3, revision: samples.revisionValue11, value: legacy });
    assert.deepEqual(storage.settings.readVersioned(UPDATE_PREFERENCES), {
      version: samples.versionValue5,
      revision: samples.revisionValue11,
      value: { ...fields, backupBeforeUpdate, applyTiming, automaticInstall, channel: samples.channelAll, deferredVersion: legacy.deferredVersion, interval: legacy.interval, automaticCheck: samples.automaticCheck }
    });
    const updated = storage.settings.writeVersioned(UPDATE_PREFERENCES, samples.writeVersionedSecond, { ...storage.settings.readVersioned(UPDATE_PREFERENCES).value, channel: samples.channel });
    assert.equal(updated.value.channel, samples.expectedChannelRc);
    assert.deepEqual(storage.settings.readVersioned(UPDATE_PREFERENCES), updated);
  } finally {
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

const fixtureLicence = {
  revision: testData.setup.revision,
  digests: { en: testData.setup.repeat.repeat(testData.setup.repeatValue64), ja: testData.setup.repeatB.repeat(testData.setup.repeatValue64) }
};

function signedUpdateFixture(platform = "win32", extension = platform === "win32" ? testData.setup.sample : platform === "darwin" ? testData.setup.samplePkg : testData.setup.sampleAppImage, licence = fixtureLicence) {
  const version = testData.setup.version;
  const name = artifactNames(platform, testData.setup.artifactNamesSecond, version).find((entry) => entry.endsWith(`.${extension}`));
  assert.ok(name);
  const asset = { name, size: testData.setup.size, digest: fixtureDigest, url: `${RELEASE_WEB}/download/v${version}/${name}` };
  const { privateKey, publicKey } = generateKeyPairSync(testData.setup.generateKeyPairSync);
  const payload = JSON.stringify({ version, name, size: asset.size, sha256: asset.digest, licence });
  const proof = JSON.stringify({ payload, signature: sign(testData.setup.sign, Buffer.from(payload), privateKey).toString("base64") });
  const signature = { name: `${name}${RELEASE_SOURCE.signatureSuffix}`, size: Buffer.byteLength(proof), digest: createHash("sha256").update(proof).digest("hex"), url: `${asset.url}${RELEASE_SOURCE.signatureSuffix}` };
  const release = { tag_name: `v${version}`, draft: testData.setup.draft, prerelease: testData.setup.prerelease, assets: [asset, signature].map((file) => ({ name: file.name, state: testData.setup.state, size: file.size, digest: `sha256:${file.digest}`, browser_download_url: file.url })) };
  return { version, asset, proof, signature, release, publicKey: publicKey.export(testData.setup.export()).toString() };
}

test(messages.logText("test.settings.update-authentication"), () => {
  const samples = testData.settingsUpdateAuthentication;
  const fixture = signedUpdateFixture();
  verifyReleaseSignature(fixture.version, fixture.asset, fixture.proof, fixture.publicKey);
  assert.throws(() => verifyReleaseSignature(samples.verifyReleaseSignature, fixture.asset, fixture.proof, fixture.publicKey));
  assert.throws(() => verifyReleaseSignature(fixture.version, { ...fixture.asset, digest: samples.repeat.repeat(samples.repeatValue64) }, fixture.proof, fixture.publicKey));
  assert.throws(() => verifyReleaseSignature(fixture.version, fixture.asset, fixture.proof, signedUpdateFixture().publicKey));
  for (const licence of [
    { ...fixtureLicence, revision: samples.revision },
    {
      ...fixtureLicence,
      digests: { ...fixtureLicence.digests, ja: samples.repeatC.repeat(samples.repeatValue64) }
    }
  ]) {
    const revised = signedUpdateFixture(samples.signedUpdateFixture, samples.signedUpdateFixtureSecond, licence);
    const installer = createUpdateInstaller({
      platform: samples.platform,
      arch: samples.arch,
      current: samples.current,
      executable: samples.executable,
      appImage: undefined,
      root: samples.root,
      publicKey: revised.publicKey,
      acceptedLicence: () => fixtureLicence,
      relaunch: () => assert.fail()
    });
    const update = { version: revised.version, asset: revised.asset, signature: revised.proof, path: samples.path };
    assert.deepEqual(verifyReleaseSignature(revised.version, revised.asset, revised.proof, revised.publicKey), licence);
    assert.equal(installer.licenceCompatible(update), false);
    assert.throws(() => installer.reserve(update), (error) => error instanceof ApplicationFailure && error.error.id === "error.updates.licence");
    assert.throws(() => installer.launch(update), (error) => error instanceof ApplicationFailure && error.error.id === "error.updates.licence");
  }
  const candidate = selectRelease([fixture.release], samples.selectReleaseSecond, samples.selectReleaseThird, samples.selectReleaseFourth, samples.selectReleaseFifth);
  assert.deepEqual(candidate.assets[0].signature, fixture.signature);
});

test(messages.logText("test.settings.update-controls"), () => {
  const samples = testData.settingsUpdateControls;
  const calls = [];
  const jsx = (type, props) => typeof type === "function" ? type(props) : { type, props };
  const runtime = { jsx, jsxs: jsx, Fragment: Symbol() };
  const memo = (component) => ({ type: component });
  const preferences = load(join(root, "src/config/settings/updates/preferences.js"));
  const release = load(join(root, "src/config/settings/updates/release.js"));
  const updateState = load(join(root, "src/config/settings/updates/state.js"));
  const { INITIAL_UPDATE_SNAPSHOT } = updateState;
  const navigation = load(join(root, "src/config/ui/navigation/navigation.js"));
  const controls = samples.controls();
  const moduleExports = samples.moduleExports();

  function compile(path, output, imports) {
    const { outputText } = ts.transpileModule(readFileSync(requirePath(path), "utf8"), {
      compilerOptions: { ...compilerOptions, jsx: ts.JsxEmit.ReactJSX }
    });
    compileFunction(outputText, samples.compileFunctionSecond())(output, (name) => name === "react/jsx-runtime" ? runtime : imports[name]);
  }

  function nodes(node) {
    if (Array.isArray(node)) return node.flatMap(nodes);
    if (!node || typeof node !== "object") return [];
    return [node, ...nodes(node.props?.children)];
  }

  compile("src/ui/pages/settings/updates/controls.tsx", controls, {
    "../../../../config/settings/updates/preferences": preferences,
    "../../../components/settings/setting-timing": {
      SettingTiming: (props) => ({ type: samples.type, props })
    }
  });
  compile("src/ui/pages/settings/updates/updates.tsx", moduleExports, {
    react: { memo },
    "../../../../config/settings/updates/preferences": preferences,
    "../../../../config/settings/updates/release": release,
    "../../../../config/settings/updates/state": updateState,
    "../../../../config/ui/navigation/navigation": navigation,
    "../../../client/state/transport": {
      desktop: {
        setUpdatePreferences: async (value) => calls.push(value)
      },
      reportClientFailure: () => undefined
    },
    "../../../components/settings/settings-section": {
      SettingsSection: ({ children }) => children
    },
    "../../../components/overlays/contextual-help": {
      ContextualHelp: () => null
    },
    "./controls": controls
  });

  function render(automaticCheck, candidate, deferredVersion = null, busy = false, ready = false, reserved = false) {
    const value = { ...DEFAULT_UPDATE_PREFERENCES, automaticCheck, deferredVersion, interval: samples.interval, automaticInstall: ready };
    const updates = {
      ...INITIAL_UPDATE_SNAPSHOT,
      supported: samples.supported,
      candidate,
      download: ready ? { ...INITIAL_UPDATE_SNAPSHOT.download, status: samples.status } : INITIAL_UPDATE_SNAPSHOT.download,
      application: reserved ? { ...INITIAL_UPDATE_SNAPSHOT.application, phase: samples.phase } : INITIAL_UPDATE_SNAPSHOT.application,
      preferences: { version: UPDATE_PREFERENCES.version, revision: samples.revision, value }
    };
    return nodes(moduleExports.UpdateSettings.type({
      updates,
      busy,
      text: ({ id, params }) => params?.version ? `${id}:${params.version}` : id
    }));
  }

  const candidate = selectRelease([updateRelease(samples.updateRelease)], samples.selectReleaseSecond, samples.selectReleaseThird, samples.selectReleaseFourth, samples.selectReleaseFifth);
  const interval = (tree) => tree.find((node) => node.props.id === "update-interval").props;
  const action = (tree, text) => tree.find((node) => node.type === "button" && node.props.children === text)?.props;
  const off = render(samples.render, samples.renderSecond);
  assert.equal(interval(off).disabled, true);
  assert.equal(interval(off).value, samples.expectedValue);
  assert.equal(action(off, samples.actionSecond).disabled, false);
  assert.equal(action(off, samples.actionSecondUiUpdatesDeferUnavailable).disabled, true);
  const on = render(samples.renderEnabled, candidate);
  assert.equal(interval(on).disabled, false);
  assert.equal(interval(on).value, samples.expectedValue);
  assert.equal(interval(render(samples.renderEnabled, candidate, samples.renderThird, samples.renderFourth)).disabled, true);
  const channel = on.find((node) => node.props.id === "update-channel");
  assert.deepEqual(channel.props.children.map((entry) => entry.props.value), samples.expectedMap());
  const current = action(on, samples.actionSecondUiUpdatesDeferAction011Rc53);
  assert.equal(current.disabled, false);
  current.onClick();
  assert.equal(calls.at(samples.at).expectedRevision, samples.expectedExpectedRevision);
  assert.equal(calls.at(samples.at).value.deferredVersion, samples.expectedDeferredVersion);
  const deferred = render(samples.render, candidate, samples.renderThirdValue011Rc52);
  assert.equal(action(deferred, samples.actionSecondUiUpdatesDeferAction011Rc53).disabled, false);
  action(deferred, samples.actionSecondUiUpdatesDeferClear011Rc52).onClick();
  assert.equal(calls.at(samples.at).value.deferredVersion, null);
  assert.equal(action(render(samples.render, samples.renderSecond, samples.renderThirdValue011Rc52), samples.actionSecondUiUpdatesDeferClear011Rc52).disabled, false);
  assert.equal(action(render(samples.render, candidate, samples.renderThirdValue011Rc53), samples.actionSecondUiUpdatesDeferAction011Rc53), undefined);
  const unavailable = render(samples.render, candidate, samples.renderThird, samples.renderFourthDisabled, samples.renderFifth);
  assert.ok(unavailable.some((node) => node.type === "timing" && node.props.details?.includes(samples.includes)));
  assert.ok(!unavailable.some((node) => node.props.children === "ui.updates.apply.unavailable"));
  const reserved = render(samples.render, candidate, samples.renderThird, samples.renderFourthDisabled, samples.renderFifth, samples.renderSixth);
  assert.ok(reserved.some((node) => node.props.children === "ui.updates.apply.reserved"));
  assert.equal(action(reserved, samples.actionSecondUiUpdatesApplyCancel).disabled, false);
});

test(messages.logText("test.settings.update-deferral"), async () => {
  const samples = testData.settingsUpdateDeferral;
  const directory = mkdtempSync(join(tmpdir(), samples.joinSecond));
  const storage = openStorage(directory);
  const logs = [];
  let releases = [updateRelease(samples.updateRelease)];
  const dependencies = {
    current: samples.current,
    platform: samples.platform,
    arch: samples.arch,
    supported: samples.supported,
    settings: storage.settings,
    notes: createReleaseNotes(storage.settings, samples.createReleaseNotesSecond, () => samples.createReleaseNotesThird),
    request: async (url) => String(url).startsWith(RELEASE_API) ? Response.json(releases) : new Response(samples.response),
    installer: createUpdateInstaller({
      platform: samples.platform,
      arch: samples.arch,
      current: samples.current,
      executable: join(directory, samples.joinSecondOusiaExe),
      root: join(directory, samples.joinSecondStaged),
      publicKey: signedUpdateFixture().publicKey,
      acceptedLicence: () => fixtureLicence,
      relaunch: () => undefined
    }),
    openRelease: async () => undefined,
    downloadRoot: () => directory,
    backup: () => directory,
    revealDownload: () => undefined,
    changed: () => undefined,
    log: (message) => logs.push(message.id)
  };
  let service = createUpdateService(dependencies);
  const defer = (version) => {
    const current = service.snapshot().preferences;
    service.setPreferences({
      expectedRevision: current.revision,
      value: { ...current.value, deferredVersion: version }
    });
  };
  const notices = () => logs.filter((id) => id === "log.updates.available").length;
  try {
    service.start();
    assert.equal(service.snapshot().candidate, null);
    assert.throws(() => defer(samples.defer));
    await service.check(samples.check);
    assert.equal(service.snapshot().candidate.version, samples.expectedVersion);
    assert.equal(notices(), 1);
    await service.check(samples.check);
    assert.equal(notices(), 1);
    defer(samples.defer);
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.snapshot().preferences.value.deferredVersion, samples.expectedDeferredVersion);
    await service.check(samples.check);
    assert.equal(notices(), 1);
    assert.equal(service.snapshot().candidate.version, samples.expectedVersion);
    await service.check();
    assert.equal(notices(), samples.expectedNotices);
    releases = [updateRelease(samples.updateReleaseValue011Rc53), ...releases];
    await service.check(samples.check);
    assert.equal(notices(), samples.expectedNoticesValue3);
    assert.equal(service.snapshot().candidate.version, samples.expectedVersionValue011Rc53);
    defer(samples.deferValue011Rc53);
    assert.equal(service.snapshot().preferences.value.deferredVersion, samples.expectedDeferredVersionValue011Rc53);
    await service.check(samples.check);
    assert.equal(notices(), samples.expectedNoticesValue3);
    defer(samples.deferNull);
    await service.check(samples.check);
    assert.equal(notices(), samples.expectedNoticesValue4);
    assert.equal(service.snapshot().preferences.value.deferredVersion, null);
    const current = service.snapshot().preferences;
    service.setPreferences({
      expectedRevision: current.revision,
      value: { ...current.value, channel: samples.channel }
    });
    await service.check();
    assert.equal(service.snapshot().candidate, null);
    assert.equal(service.snapshot().status, samples.expectedStatus);
    releases = [updateRelease(samples.updateReleaseValue011), ...releases];
    await service.check();
    assert.equal(service.snapshot().candidate.version, samples.expectedVersionValue011);
    defer(samples.deferValue011);
    assert.equal(service.snapshot().preferences.value.deferredVersion, samples.expectedDeferredVersionValue011);
  } finally {
    service.dispose();
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-application"), async () => {
  const samples = testData.settingsUpdateApplication;
  const directory = mkdtempSync(join(tmpdir(), samples.joinSecond));
  const storage = openStorage(directory);
  const fixture = signedUpdateFixture();
  const msi = signedUpdateFixture(samples.signedUpdateFixture, samples.signedUpdateFixtureSecond);
  fixture.release.assets.push(msi.release.assets[0]);
  const executable = join(directory, samples.joinSecondOusiaExe);
  writeFileSync(executable, samples.writeFileSyncSecond);
  writeFileSync(join(directory, samples.joinSecondUninstallOusiaExe), samples.writeFileSyncSecondUninstaller);
  const calls = [];
  const logs = [];
  let failBackup = false;
  let transfers = 0;
  const installer = createUpdateInstaller({
    platform: samples.platform,
    arch: samples.arch,
    current: samples.current,
    executable,
    root: join(directory, samples.joinSecondStaged),
    publicKey: fixture.publicKey,
    acceptedLicence: () => fixtureLicence,
    relaunch: (path, args) => {
      assert.equal(readFileSync(path, "utf8"), samples.expectedReadFileSync);
      calls.push(args);
    }
  });
  const dependencies = {
    current: samples.current,
    platform: samples.platform,
    arch: samples.arch,
    supported: samples.supported,
    settings: storage.settings,
    installer,
    notes: createReleaseNotes(storage.settings, samples.createReleaseNotesSecond, () => samples.createReleaseNotesThird),
    request: async (url) => {
      if (String(url).startsWith(RELEASE_API)) return Response.json([fixture.release]);
      if (String(url) === fixture.signature.url) return new Response(fixture.proof);
      if (String(url) === fixture.asset.url || String(url) === msi.asset.url) {
        transfers += 1;
        return new Response(samples.response);
      }
      throw new ApplicationFailure(samples.applicationFailure());
    },
    openRelease: async () => undefined,
    downloadRoot: () => join(directory, samples.joinSecondDownloads),
    backup: () => {
      calls.push(samples.push);
      if (failBackup) throw new ApplicationFailure(samples.applicationFailureId());
      return storage.backup();
    },
    revealDownload: (path) => {
      assert.ok(readdirSync(path).includes(fixture.asset.name));
      assert.ok(readdirSync(path).includes(msi.asset.name));
      calls.push(samples.pushReveal);
    },
    changed: () => undefined,
    log: (message) => logs.push(message.id)
  };
  let service = createUpdateService(dependencies);
  try {
    service.start();
    await service.check();
    assert.equal(service.snapshot().application.capability, samples.expectedCapability);
    assert.equal(service.snapshot().application.phase, samples.expectedPhase);
    await service.revealDownload();
    assert.deepEqual(calls, samples.expectedCalls());
    calls.length = samples.length;
    const automatic = service.snapshot().preferences;
    service.setPreferences({
      expectedRevision: automatic.revision,
      value: { ...automatic.value, automaticInstall: samples.automaticInstall, applyTiming: samples.applyTiming }
    });
    await service.check();
    assert.equal(service.snapshot().application.phase, samples.expectedPhaseReserved);
    assert.ok(!logs.includes(samples.includes));
    assert.deepEqual(calls, samples.expectedCalls2());
    assert.equal(service.cancelApplication(), true);
    assert.equal(service.snapshot().application.phase, samples.expectedPhase);
    assert.equal(storage.settings.read(SETTING_KEYS.updateReservation), null);
    await service.check();
    assert.equal(service.snapshot().application.phase, samples.expectedPhaseReserved);
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.snapshot().application.phase, samples.expectedPhaseReserved);
    service.beginShutdown(samples.beginShutdown);
    assert.equal(service.prepareRestart(), null);
    assert.deepEqual(calls, samples.expectedCalls2());
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.beginRestart(), true);
    assert.equal(service.prepareRestart(new ApplicationFailure(samples.applicationFailure2())), null);
    assert.deepEqual(calls, samples.expectedCalls2());
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.beginRestart(), true);
    failBackup = true;
    assert.equal(service.prepareRestart(), null);
    assert.deepEqual(calls, samples.expectedCalls3());
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    service.beginShutdown(samples.beginShutdownEnabled);
    assert.equal(service.snapshot().application.phase, samples.expectedPhaseApplying);
    failBackup = false;
    const reserved = storage.settings.read(SETTING_KEYS.updateReservation);
    const launch = service.prepareRestart(undefined, samples.prepareRestartSecond);
    assert.equal(typeof launch, samples.expectedValue);
    assert.deepEqual(calls, samples.expectedCalls4());
    launch();
    assert.deepEqual(calls, samples.expectedCalls5());
    assert.deepEqual(storage.settings.read(SETTING_KEYS.updateReservation), reserved);
    installer.launch(installer.restore(reserved));
    assert.deepEqual(calls.at(samples.at), samples.expectedAt());
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    await service.check();
    assert.equal(service.snapshot().application.phase, samples.expectedPhase);
    assert.equal(service.snapshot().download.status, samples.expectedStatus);
    assert.equal(transfers, samples.expectedTransfers);
    service.dispose();
    service = createUpdateService({ ...dependencies, current: fixture.version });
    service.start();
    assert.ok(logs.includes(samples.includesLogUpdatesApplied));
  } finally {
    service.dispose();
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-cache"), async () => {
  const samples = testData.settingsUpdateCache;
  const directory = mkdtempSync(join(tmpdir(), samples.joinSecond));
  try {
    const storageRoot = join(directory, samples.joinSecondCache);
    const legacyRoot = join(directory, samples.joinSecondDownloads);
    const fixture = signedUpdateFixture();
    const msi = signedUpdateFixture(samples.signedUpdateFixture, samples.signedUpdateFixtureSecond);
    const assets = [fixture.asset, msi.asset];
    let transfers = 0;
    const request = async () => {
      transfers += 1;
      return new Response(samples.response);
    };
    for (let startup = 0; startup < 3; startup += 1) {
      pruneUpdateCache(storageRoot, samples.pruneUpdateCacheSecond);
      const cache = updateCacheDirectory(storageRoot, fixture.version);
      for (const asset of assets) await cachedAsset(request, asset, cache, new AbortController().signal, () => undefined, () => undefined);
      assert.deepEqual(readdirSync(cache).sort(), assets.map((asset) => asset.name).sort());
    }
    assert.equal(transfers, samples.expectedTransfers);
    const obsolete = join(legacyRoot, samples.joinSecondOusiaUpdate5zg75O);
    const unrelated = join(legacyRoot, samples.joinSecondOusiaUpdateAbcdef);
    mkdirSync(obsolete, { recursive: true });
    mkdirSync(unrelated, { recursive: true });
    writeFileSync(join(obsolete, msi.asset.name), samples.writeFileSyncSecond);
    writeFileSync(join(unrelated, samples.joinSecondPersonalTxt), samples.writeFileSyncSecondKeep);
    removeLegacyDownloads(legacyRoot, samples.removeLegacyDownloadsSecond, samples.removeLegacyDownloadsThird);
    assert.deepEqual(readdirSync(legacyRoot), samples.expectedReaddirSync());
    pruneUpdateCache(storageRoot, fixture.version);
    assert.deepEqual(readdirSync(storageRoot), samples.expectedReaddirSync2());
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-appimage"), () => {
  const samples = testData.settingsUpdateAppimage;
  const directory = mkdtempSync(join(realpathSync(tmpdir()), samples.joinSecond));
  try {
    const fixture = signedUpdateFixture(samples.signedUpdateFixture);
    const appImage = join(directory, samples.joinSecondCurrentAppImage);
    const path = join(directory, fixture.asset.name);
    writeFileSync(appImage, samples.writeFileSyncSecond, { mode: 0o755 });
    writeFileSync(path, samples.writeFileSyncSecondAbc);
    let failLaunch = true;
    let relaunches = 0;
    const installer = createUpdateInstaller({
      platform: samples.platform,
      arch: samples.arch,
      current: samples.current,
      executable: appImage,
      appImage,
      root: join(directory, samples.joinSecondStaged),
      publicKey: fixture.publicKey,
      acceptedLicence: () => fixtureLicence,
      relaunch: (file) => {
        assert.equal(file, appImage);
        relaunches += 1;
        if (failLaunch) throw new ApplicationFailure(samples.applicationFailure());
      }
    });
    const reserved = installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: fixture.proof });
    const update = installer.restore(reserved);
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(appImage, "utf8"), samples.expectedReadFileSync);
    failLaunch = false;
    installer.launch(update);
    assert.equal(readFileSync(appImage, "utf8"), samples.expectedReadFileSyncAbc);
    assert.equal(relaunches, samples.expectedRelaunches);
    writeFileSync(appImage, samples.writeFileSyncSecond);
    installer.launch(update, samples.launchSecond);
    assert.equal(readFileSync(appImage, "utf8"), samples.expectedReadFileSyncAbc);
    assert.equal(relaunches, samples.expectedRelaunches);
    assert.ok(readdirSync(directory).some((entry) => entry.startsWith(RELEASE_SOURCE.reservationPrefix) && readFileSync(join(directory, entry, `current.AppImage${RELEASE_SOURCE.appImageRollbackSuffix}`), "utf8") === "old"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-pkg"), () => {
  const samples = testData.settingsUpdatePkg;
  const directory = mkdtempSync(join(realpathSync(tmpdir()), samples.joinSecond));
  try {
    const fixture = signedUpdateFixture(samples.signedUpdateFixture);
    const current = samples.current;
    const bundle = join(directory, samples.joinSecondRenamedOusiaApp);
    const executable = join(bundle, samples.joinSecondContents, samples.joinThird, samples.joinFourth);
    const path = join(directory, fixture.asset.name);
    const calls = [];
    let rejectSignature = false;
    let rejectExpansion = false;
    let rejectRelaunch = false;
    let packageVersion = /** @type {string} */ (fixture.version);
    let accepted = fixtureLicence;
    let expansions = 0;

    function createBundle(destination, version, bytes) {
      mkdirSync(join(destination, samples.joinSecondContents, samples.joinThird), { recursive: true });
      writeFileSync(join(destination, samples.joinSecondContents, samples.joinThirdInfoPlist), JSON.stringify({ CFBundleIdentifier: samples.cFBundleIdentifier, CFBundleExecutable: samples.cFBundleExecutable, CFBundleShortVersionString: version }));
      writeFileSync(join(destination, samples.joinSecondContents, samples.joinThird, samples.joinFourth), bytes, { mode: 0o755 });
    }

    createBundle(bundle, current, samples.createBundleThird);
    writeFileSync(path, samples.writeFileSyncSecond);
    const installer = createUpdateInstaller({
      platform: samples.platform,
      arch: samples.arch,
      current,
      executable,
      appImage: undefined,
      root: join(directory, samples.joinSecondStaged),
      publicKey: fixture.publicKey,
      acceptedLicence: () => accepted,
      runTool: (tool, args) => {
        if (tool === "/usr/bin/plutil") return readFileSync(args[4], "utf8");
        if (tool === "/usr/sbin/pkgutil") {
          expansions += 1;
          assert.equal(args[0], samples.expectedValue);
          assert.equal(readFileSync(args[1], "utf8"), samples.expectedReadFileSync);
          if (rejectExpansion) throw new ApplicationFailure(samples.applicationFailure());
          createBundle(join(args[2], samples.joinSecondIoOusiaDesktopPkg, samples.joinThirdPayload, samples.joinFourthOusiaApp), packageVersion, samples.createBundleThirdNew);
        } else if (tool === "/usr/bin/ditto") cpSync(args[0], args[1], { recursive: true });
        else {
          assert.equal(tool, samples.expectedTool);
          assert.deepEqual(args.slice(samples.slice, samples.sliceSecond), samples.expectedSlice());
          if (rejectSignature) throw new ApplicationFailure(samples.applicationFailure());
        }
        return samples.returnedValue;
      },
      relaunch: (file) => {
        calls.push(file);
        if (rejectRelaunch) throw new ApplicationFailure(samples.applicationFailure());
      }
    });
    assert.equal(installer.canInstall(fixture.asset), true);
    assert.throws(() => installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: samples.signature }));
    const reservation = installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: fixture.proof });
    const update = installer.restore(reservation);
    accepted = { ...fixtureLicence, revision: samples.revision };
    assert.throws(() => installer.launch(update), (error) => error instanceof ApplicationFailure && error.error.id === "error.updates.licence");
    assert.equal(expansions, 0);
    assert.equal(readFileSync(executable, "utf8"), samples.expectedReadFileSyncOld);
    accepted = fixtureLicence;

    rejectExpansion = true;
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(executable, "utf8"), samples.expectedReadFileSyncOld);
    rejectExpansion = false;
    packageVersion = current;
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(executable, "utf8"), samples.expectedReadFileSyncOld);
    packageVersion = fixture.version;
    rejectSignature = true;
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(executable, "utf8"), samples.expectedReadFileSyncOld);
    rejectSignature = false;
    rejectRelaunch = true;
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(executable, "utf8"), samples.expectedReadFileSyncOld);
    rejectRelaunch = false;
    installer.launch(update, samples.launchSecond);
    assert.equal(readFileSync(executable, "utf8"), samples.expectedReadFileSyncNew);
    assert.deepEqual(calls, [executable]);
    assert.ok(readdirSync(directory).some((entry) => entry.startsWith(RELEASE_SOURCE.reservationPrefix) && readFileSync(join(directory, entry, samples.joinThirdRenamedOusiaAppPrevious, samples.joinFourthContents, samples.joinFifth, samples.joinSixth), "utf8") === "old"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-msi"), () => {
  const samples = testData.settingsUpdateMsi;
  const directory = mkdtempSync(join(realpathSync(tmpdir()), samples.joinSecond));
  try {
    const fixture = signedUpdateFixture(samples.signedUpdateFixture, samples.signedUpdateFixtureSecond);
    const path = join(directory, fixture.asset.name);
    writeFileSync(path, samples.writeFileSyncSecond);
    const registration = samples.registration();
    let registered = registration;
    const executable = samples.executable;
    const commands = [];

    function decodeCommand(file, args) {
      assert.equal(file, samples.expectedFile);
      assert.deepEqual(args.slice(samples.slice, samples.sliceSecond), samples.expectedSlice());
      const source = Buffer.from(args.at(samples.at), "base64").toString(samples.toString);
      const encoded = source.match(samples.match())?.[1];
      assert.ok(encoded);

      const data = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
      assert.equal(data.executable, executable);
      assert.equal(data.name, samples.expectedName);
      return { source, data };
    }

    const installer = createUpdateInstaller({
      platform: samples.platform,
      arch: samples.arch,
      current: samples.current,
      executable,
      appImage: undefined,
      root: join(directory, samples.joinSecondStaged),
      publicKey: fixture.publicKey,
      acceptedLicence: () => fixtureLicence,
      systemRoot: samples.systemRoot,
      appRoot: requirePath(samples.requirePath),
      language: () => samples.language,
      runTool: (file, args) => {
        const { source, data } = decodeCommand(file, args);
        const { diagnostics, ...query } = data;
        assert.deepEqual(query, { name: samples.name, executable });
        assert.ok(diagnostics);
        assert.match(source, samples.expectedSource());
        assert.doesNotMatch(source, samples.expectedSource2());
        assert.match(source, samples.expectedSource3());
        assert.match(source, samples.expectedSource4());
        return JSON.stringify(registered);
      },
      relaunch: (file, args) => {
        const { source, data } = decodeCommand(file, args);
        assert.equal(data.msiexec, samples.expectedMsiexec);
        assert.equal(data.digest, fixture.asset.digest);
        assert.equal(readFileSync(data.path, "utf8"), samples.expectedReadFileSync);
        assert.equal(data.productCode, registration.productCode);
        assert.equal(data.upgradeCode, registration.upgradeCode);
        assert.equal(data.context, registration.context);
        assert.match(source, samples.expectedSource2());
        assert.match(source, samples.expectedSource5());
        assert.match(source, samples.expectedSource6());
        assert.match(source, samples.expectedSource7());
        assert.match(source, samples.expectedSource8());
        assert.match(source, samples.expectedSource9());
        commands.push(data);
      }
    });
    assert.equal(installer.canInstall(fixture.asset), true);
    assert.equal(installer.canInstall(signedUpdateFixture().asset), false);
    assert.throws(() => installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: samples.signature }));
    const reservation = installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: fixture.proof });
    const update = installer.restore(reservation);
    registered = { ...registration, upgradeCode: samples.upgradeCode };
    assert.throws(() => installer.launch(update));
    assert.deepEqual(commands, samples.expectedCommands());
    registered = registration;
    installer.launch(update, samples.launchSecond);
    installer.launch(update);
    assert.deepEqual(commands.map((entry) => entry.restart), samples.expectedMap());
    assert.deepEqual(commands.map((entry) => entry.context), samples.expectedMap2());
    writeFileSync(update.path, samples.writeFileSyncSecondTampered);
    assert.throws(() => installer.launch(update));
    assert.equal(commands.length, samples.expectedLength);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
