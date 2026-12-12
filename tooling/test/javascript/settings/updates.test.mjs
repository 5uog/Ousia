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
import { compileSources } from "../helpers/compile.mjs";
import { compilerOptions } from "../helpers/config/compilation.mjs";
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
    updateRelease(samples.obsoleteCandidate),
    updateRelease(samples.compatibleCandidate),
    updateRelease(samples.incompatibleArchitectureCandidate, samples.incompatibleArchitecture),
    { ...updateRelease(samples.nextRcCandidate), draft: samples.draftRelease },
    updateRelease(samples.previousProductRelease)
  ];

  assert.equal(compareProductVersions(samples.doubleDigitRevision, samples.singleDigitRevision), 1);
  assert.equal(selectRelease(releases, samples.installedRcVersion, samples.rcChannel, samples.targetPlatform, samples.targetArchitecture)?.version, samples.expectedCompatibleCandidate);
  assert.equal(selectRelease(releases, samples.installedRcVersion, samples.stableChannel, samples.targetPlatform, samples.targetArchitecture), null);
  assert.equal(selectRelease([...releases, updateRelease(samples.stableCandidate)], samples.installedRcVersion, samples.stableChannel, samples.targetPlatform, samples.targetArchitecture)?.version, samples.expectedStableCandidate);
  assert.equal(selectRelease(releases, samples.installedCompatibleCandidate, samples.rcChannel, samples.targetPlatform, samples.targetArchitecture), null);

  const mixed = [...releases, updateRelease(samples.stableCandidate)];
  assert.equal(selectRelease(mixed, samples.installedRcVersion, samples.rcChannel, samples.targetPlatform, samples.targetArchitecture)?.version, samples.expectedCompatibleCandidate);
  assert.equal(selectRelease(mixed, samples.installedRcVersion, samples.allChannel, samples.targetPlatform, samples.targetArchitecture)?.version, samples.expectedStableCandidate);
  assert.equal(selectRelease([...mixed, updateRelease(samples.nextProductPrerelease)], samples.installedRcVersion, samples.allChannel, samples.targetPlatform, samples.targetArchitecture)?.version, samples.expectedNextProductPrerelease);
  assert.equal(selectRelease([updateRelease(samples.stableCandidate)], samples.installedRcVersion, samples.rcChannel, samples.targetPlatform, samples.targetArchitecture), null);
  assert.equal(selectRelease(mixed, samples.installedStableVersion, samples.allChannel, samples.targetPlatform, samples.targetArchitecture), null);

  assert.ok(compareProductVersions(samples.higherThirdRevision, samples.lowerThirdRevision) > 0);
  assert.equal(selectRelease([updateRelease(samples.thirdRevisionCandidate)], samples.installedSecondRevision, samples.allChannel, samples.targetPlatform, samples.targetArchitecture)?.version, samples.expectedThirdRevision);
  assert.equal(compareProductVersions(samples.nextRcWithoutRevision, samples.previousRcWithRevision), 1);
  assert.ok(compareProductVersions(samples.firstRcRevision, samples.unrevisedRc) > 0);

  assert.ok(compareProductVersions(samples.secondRcRevision, samples.precedingRcRevision) > 0);
  assert.equal(selectRelease([updateRelease(samples.secondRevisionCandidate)], samples.installedFirstRevision, samples.rcChannel, samples.targetPlatform, samples.targetArchitecture)?.version, samples.expectedSecondRevision);
  assert.equal(selectRelease([updateRelease(samples.firstRevisionCandidate)], samples.installedUnrevisedRc, samples.rcChannel, samples.targetPlatform, samples.targetArchitecture)?.version, samples.expectedFirstRevision);
  assert.equal(selectRelease([updateRelease(samples.firstRevisionCandidate)], samples.installedUnrevisedRc, samples.stableChannel, samples.targetPlatform, samples.targetArchitecture), null);

  assert.equal(selectRelease([...releases.filter((release) => !release.draft), updateRelease(samples.nextRcCandidate)], samples.installedRcVersion, samples.rcChannel, samples.targetPlatform, samples.targetArchitecture)?.version, samples.expectedNextRc);
  assert.equal(selectRelease([...releases, updateRelease(samples.nextRcCandidate)], samples.installedUnrevisedRc, samples.rcChannel, samples.targetPlatform, samples.targetArchitecture), null);
});

test(messages.logText("test.settings.update-discovery"), async () => {
  const samples = testData.settingsUpdateDiscovery;
  const pages = [];
  const releases = await listReleases(async (url) => {
    pages.push(url.searchParams.get(samples.pageParameter));
    return Response.json([pages.length], { headers: pages.length === 1 ? samples.nextPageHeaders() : samples.lastPageHeaders() });
  }, new AbortController().signal);

  assert.deepEqual(pages, samples.expectedPages());
  assert.deepEqual(releases, samples.expectedReleases());

  await assert.rejects(listReleases(async () => new Response(samples.response, samples.rateLimitResponse()), new AbortController().signal), (error) => error instanceof ReleaseRequestFailure && error.retryAt !== null && error.retryAt >= Date.now() + 3599000);
});

test(messages.logText("test.settings.update-acquisition"), async () => {
  const samples = testData.settingsUpdateAcquisition;
  const directory = mkdtempSync(join(tmpdir(), samples.temporaryScope));
  try {
    const asset = selectRelease([updateRelease(samples.candidateVersion)], samples.installedVersion, samples.channel, samples.platform, samples.architecture).assets[0];
    const signal = new AbortController().signal;

    const path = await downloadAsset(async () => new Response(samples.validPayload), asset, directory, signal, () => {}, () => {});
    assert.equal(readFileSync(path, "utf8"), samples.expectedPayload);

    await assert.rejects(downloadAsset(async () => new Response(samples.corruptPayload), asset, directory, signal, () => {}, () => {}));
    await assert.rejects(downloadAsset(async () => new Response(samples.redirectBody, samples.redirectResponse()), asset, directory, signal, () => {}, () => {}));

    const controller = new AbortController();
    controller.abort();
    await assert.rejects(downloadAsset(async () => new Response(samples.validPayload), asset, directory, controller.signal, () => {}, () => {}));
    assert.equal(readdirSync(directory).length, 1);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-notes-acknowledgement"), () => {
  const samples = testData.settingsUpdateNotesAcknowledgement;
  let recorded = samples.previousAcknowledgement;
  const notes = createReleaseNotes({
    read: () => recorded,
    write: (_, version) => {
      recorded = version;
    }
  }, samples.currentVersion, () => samples.releaseDocument);

  assert.equal(notes.startup(samples.showOnStartup).version, samples.expectedUnacknowledgedVersion);
  notes.markSeen();
  assert.equal(notes.startup(samples.showOnStartup), null);

  recorded = samples.previousAcknowledgement;
  assert.equal(notes.startup(samples.disableOnStartup), null);
  assert.equal(recorded, samples.expectedAcknowledgedVersion);
});

test(messages.logText("test.settings.update-notes-document"), () => {
  const samples = testData.settingsUpdateNotesDocument;
  const { releaseNotesDocument, releaseNotesPath } = load(join(root, "src/config/settings/updates/release.js"));
  const title = samples.title;
  const body = samples.body;

  assert.equal(releaseNotesPath(samples.releaseVersion), samples.expectedDocumentPath);
  assert.deepEqual(releaseNotesDocument(`# ${title}\r\n${body}`), { title, body });
  assert.deepEqual(releaseNotesDocument(`# ${title}`), { title, body: samples.emptyBody });

  let recorded = samples.previousAcknowledgement;
  const notes = createReleaseNotes({
    read: () => recorded,
    write: (_, version) => {
      recorded = version;
    }
  }, samples.currentVersion, () => `# ${title}\r\n${body}`);

  assert.deepEqual(notes.startup(samples.showOnStartup), notes.current());
  assert.deepEqual(releaseNotesDocument(notes.current().body), { title, body });
  notes.markSeen();
  assert.equal(recorded, samples.expectedAcknowledgedVersion);
  assert.equal(notes.startup(samples.showOnStartup), null);
});

test(messages.logText("test.settings.update-notes-rendering"), async () => {
  const samples = testData.settingsUpdateNotesRendering;
  const source = readFileSync(requirePath("src/ui/components/overlays/release-notes.tsx"), "utf8");
  const jsxCompilerOptions = { ...compilerOptions, jsx: ts.JsxEmit.ReactJSX };
  const { outputText } = ts.transpileModule(source, { compilerOptions: jsxCompilerOptions });

  const imports = { "../../../config/settings/updates/release": load(join(root, "src/config/settings/updates/release.js")), micromark: await import("micromark") };
  const moduleExports = samples.moduleExports();
  compileFunction(outputText, samples.moduleParameters())(moduleExports, (name) => Object.hasOwn(imports, name) ? imports[name] : load(name));

  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");

  const version = samples.version;
  const title = `[v${version}] Fixture`;
  const body = [`# ${title}`, samples.blankLine, samples.sectionHeading, samples.blankLine, samples.boldAndCodeItem, samples.emphasisItem, samples.blankLine, samples.orderedListItem, samples.blankLine, samples.unsafeHtml, samples.blankLine, samples.unsafeLink].join(samples.lineSeparator);
  const props = {
    notes: { version, body },
    text: ({ id }) => id,
    acknowledge: () => {}
  };

  const html = renderToStaticMarkup(createElement(moduleExports.ReleaseNotesDialog, props));

  assert.match(html, samples.expectedAccessibleDialog());
  assert.match(html, samples.expectedVersionHeading());
  assert.equal(html.split(title).length, samples.expectedHeadingSplitLength);
  assert.doesNotMatch(html, samples.unexpectedCurrentVersionLabel());
  assert.match(html, samples.expectedSectionHeading());
  assert.match(html, samples.expectedUnorderedList());
  assert.match(html, samples.expectedOrderedList());
  assert.match(html, samples.expectedEscapedScript());
  assert.doesNotMatch(html, samples.forbiddenExecutableMarkup());
  assert.match(html, samples.expectedCloseAction());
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
  const directory = mkdtempSync(join(tmpdir(), samples.temporaryScope));
  const source = join(directory, samples.sourceDirectory);
  mkdirSync(source);
  const storage = openStorage(source);
  try {
    const record = storage.files.commit({ kind: samples.kind, origin: samples.origin, data: Buffer.from(samples.registeredContent) });
    storage.settings.writeWithFiles(samples.registeredSettingKey, samples.initialSettingValue(), new Map([
      [samples.registeredReference, record.id]
    ]));
    const snapshot = storage.backup();
    storage.settings.write(samples.updatedSettingKey, samples.updatedSettingValue());
    const restored = restoreBackup(snapshot, directory);
    const recovered = openStorage(restored);
    try {
      assert.deepEqual(recovered.settings.read(samples.readSettingKey), samples.expectedInitialSetting());
      assert.equal(recovered.settings.references(samples.referenceSettingKey).get(samples.referenceKey), record.id);
      assert.equal(recovered.files.read(record.id).toString(), samples.expectedRegisteredContent);
      assert.equal(recovered.fileRoot(), join(restored, STORAGE_PATHS.files));
      assert.deepEqual(storage.settings.read(samples.readSettingKey), samples.expectedUpdatedSetting());
    } finally {
      recovered.close();
    }
    writeFileSync(join(snapshot, STORAGE_PATHS.files, record.relative_path), samples.tamperedContent);
    assert.throws(() => restoreBackup(snapshot, directory));
    assert.deepEqual(storage.settings.read(samples.readSettingKey), samples.expectedUpdatedSetting());
    writeFileSync(join(storage.fileRoot(), record.relative_path), samples.tamperedContent);
    assert.throws(() => storage.backup());
  } finally {
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-preferences-migration"), () => {
  const samples = testData.settingsUpdatePreferencesMigration;
  const directory = mkdtempSync(join(tmpdir(), samples.temporaryScope));
  const storage = openStorage(directory);
  try {
    const { backupBeforeUpdate, applyTiming, automaticInstall, ...fields } = DEFAULT_UPDATE_PREFERENCES;
    const previous = { ...fields, automaticDownload: automaticInstall };
    storage.settings.write(SETTING_KEYS.updatePreferences, {
      version: samples.legacySchemaVersion,
      revision: samples.legacyRevision,
      value: { ...previous, channel: samples.legacyChannel, automaticCheck: samples.automaticCheck }
    });
    const migrated = storage.settings.readVersioned(UPDATE_PREFERENCES);
    assert.equal(migrated.revision, samples.expectedLegacyRevision);
    assert.equal(migrated.value.automaticCheck, true);
    assert.equal(migrated.version, samples.expectedCurrentSchemaVersion);
    assert.equal(migrated.value.channel, samples.expectedMigratedChannel);
    assert.equal(migrated.value.backupBeforeUpdate, backupBeforeUpdate);
    assert.equal(migrated.value.applyTiming, samples.expectedDefaultApplyTiming);
    storage.settings.writeVersioned(UPDATE_PREFERENCES, migrated.revision, { ...migrated.value, backupBeforeUpdate: samples.backupBeforeUpdate, applyTiming: samples.applyTiming });
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.applyTiming, samples.expectedApplyTimingRestart);
    storage.settings.write(SETTING_KEYS.updatePreferences, {
      version: samples.deferredVersionSchema,
      revision: samples.deferredVersionRevision,
      value: { ...previous, channel: samples.channelStable, backupBeforeUpdate: samples.backupBeforeUpdate }
    });
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.backupBeforeUpdate, false);
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.applyTiming, samples.expectedDefaultApplyTiming);
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.channel, samples.expectedChannelStable);
    const legacy = { ...previous, backupBeforeUpdate, applyTiming, channel: samples.legacyChannel, deferredVersion: samples.deferredVersion, interval: samples.interval, automaticCheck: samples.automaticCheck };
    storage.settings.write(SETTING_KEYS.updatePreferences, { version: samples.preservedChannelSchema, revision: samples.preservedChannelRevision, value: legacy });
    assert.deepEqual(storage.settings.readVersioned(UPDATE_PREFERENCES), {
      version: samples.currentSchemaVersion,
      revision: samples.preservedChannelRevision,
      value: { ...fields, backupBeforeUpdate, applyTiming, automaticInstall, channel: samples.channelAll, deferredVersion: legacy.deferredVersion, interval: legacy.interval, automaticCheck: samples.automaticCheck }
    });
    const updated = storage.settings.writeVersioned(UPDATE_PREFERENCES, samples.currentWriteRevision, { ...storage.settings.readVersioned(UPDATE_PREFERENCES).value, channel: samples.legacyChannel });
    assert.equal(updated.value.channel, samples.expectedChannelRc);
    assert.deepEqual(storage.settings.readVersioned(UPDATE_PREFERENCES), updated);
  } finally {
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

const fixtureLicence = {
  revision: testData.setup.revision,
  digests: { en: testData.setup.repeat.repeat(testData.setup.sha256HexLength), ja: testData.setup.repeatB.repeat(testData.setup.sha256HexLength) }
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
  assert.throws(() => verifyReleaseSignature(samples.signedReleaseVersion, fixture.asset, fixture.proof, fixture.publicKey));
  assert.throws(() => verifyReleaseSignature(fixture.version, { ...fixture.asset, digest: samples.repeat.repeat(samples.sha256HexLength) }, fixture.proof, fixture.publicKey));
  assert.throws(() => verifyReleaseSignature(fixture.version, fixture.asset, fixture.proof, signedUpdateFixture().publicKey));
  for (const licence of [
    { ...fixtureLicence, revision: samples.revision },
    {
      ...fixtureLicence,
      digests: { ...fixtureLicence.digests, ja: samples.repeatC.repeat(samples.sha256HexLength) }
    }
  ]) {
    const revised = signedUpdateFixture(samples.targetPlatform, samples.targetExtension, licence);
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
  const candidate = selectRelease([fixture.release], samples.installedVersion, samples.channel, samples.selectionPlatform, samples.selectionArchitecture);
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
    compileFunction(outputText, samples.moduleParameters())(output, (name) => name === "react/jsx-runtime" ? runtime : imports[name]);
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

  const candidate = selectRelease([updateRelease(samples.candidateVersion)], samples.installedVersion, samples.selectionChannel, samples.platform, samples.architecture);
  const interval = (tree) => tree.find((node) => node.props.id === "update-interval").props;
  const action = (tree, text) => tree.find((node) => node.type === "button" && node.props.children === text)?.props;
  const off = render(samples.idleCheck, samples.noCandidate);
  assert.equal(interval(off).disabled, true);
  assert.equal(interval(off).value, samples.expectedSelectedInterval);
  assert.equal(action(off, samples.checkAction).disabled, false);
  assert.equal(action(off, samples.unavailableDeferAction).disabled, true);
  const on = render(samples.activeCheck, candidate);
  assert.equal(interval(on).disabled, false);
  assert.equal(interval(on).value, samples.expectedSelectedInterval);
  assert.equal(interval(render(samples.activeCheck, candidate, samples.noDeferredVersion, samples.applicationSupported)).disabled, true);
  const channel = on.find((node) => node.props.id === "update-channel");
  assert.deepEqual(channel.props.children.map((entry) => entry.props.value), samples.expectedChannels());
  const current = action(on, samples.deferCandidateAction);
  assert.equal(current.disabled, false);
  current.onClick();
  assert.equal(calls.at(samples.lastCallIndex).expectedRevision, samples.expectedPreferenceRevision);
  assert.equal(calls.at(samples.lastCallIndex).value.deferredVersion, samples.expectedDeferredVersion);
  const deferred = render(samples.idleCheck, candidate, samples.previousDeferredVersion);
  assert.equal(action(deferred, samples.deferCandidateAction).disabled, false);
  action(deferred, samples.clearPreviousDeferredAction).onClick();
  assert.equal(calls.at(samples.lastCallIndex).value.deferredVersion, null);
  assert.equal(action(render(samples.idleCheck, samples.noCandidate, samples.previousDeferredVersion), samples.clearPreviousDeferredAction).disabled, false);
  assert.equal(action(render(samples.idleCheck, candidate, samples.candidateDeferredVersion), samples.deferCandidateAction), undefined);
  const unavailable = render(samples.idleCheck, candidate, samples.noDeferredVersion, samples.applicationUnsupported, samples.installerUnavailable);
  assert.ok(unavailable.some((node) => node.type === "timing" && node.props.details?.includes(samples.unavailableApplicationLabel)));
  assert.ok(!unavailable.some((node) => node.props.children === "ui.updates.apply.unavailable"));
  const reserved = render(samples.idleCheck, candidate, samples.noDeferredVersion, samples.applicationUnsupported, samples.installerUnavailable, samples.applicationReserved);
  assert.ok(reserved.some((node) => node.props.children === "ui.updates.apply.reserved"));
  assert.equal(action(reserved, samples.cancelApplicationAction).disabled, false);
});

test(messages.logText("test.settings.update-deferral"), async () => {
  const samples = testData.settingsUpdateDeferral;
  const directory = mkdtempSync(join(tmpdir(), samples.temporaryScope));
  const storage = openStorage(directory);
  const logs = [];
  let releases = [updateRelease(samples.firstCandidateVersion)];
  const dependencies = {
    current: samples.installedVersion,
    platform: samples.platform,
    arch: samples.arch,
    supported: samples.supported,
    settings: storage.settings,
    notes: createReleaseNotes(storage.settings, samples.notesVersion, () => samples.releaseDocument),
    request: async (url) => String(url).startsWith(RELEASE_API) ? Response.json(releases) : new Response(samples.installerPayload),
    installer: createUpdateInstaller({
      platform: samples.platform,
      arch: samples.arch,
      current: samples.installedVersion,
      executable: join(directory, samples.executableName),
      root: join(directory, samples.stagingDirectory),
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
    assert.throws(() => defer(samples.firstDeferredVersion));
    await service.check(samples.backgroundCheck);
    assert.equal(service.snapshot().candidate.version, samples.expectedFirstCandidate);
    assert.equal(notices(), 1);
    await service.check(samples.backgroundCheck);
    assert.equal(notices(), 1);
    defer(samples.firstDeferredVersion);
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.snapshot().preferences.value.deferredVersion, samples.expectedFirstDeferredVersion);
    await service.check(samples.backgroundCheck);
    assert.equal(notices(), 1);
    assert.equal(service.snapshot().candidate.version, samples.expectedFirstCandidate);
    await service.check();
    assert.equal(notices(), samples.expectedManualCheckNotices);
    releases = [updateRelease(samples.newerCandidateVersion), ...releases];
    await service.check(samples.backgroundCheck);
    assert.equal(notices(), samples.expectedNewCandidateNotices);
    assert.equal(service.snapshot().candidate.version, samples.expectedNewerCandidate);
    defer(samples.newerDeferredVersion);
    assert.equal(service.snapshot().preferences.value.deferredVersion, samples.expectedNewerDeferredVersion);
    await service.check(samples.backgroundCheck);
    assert.equal(notices(), samples.expectedNewCandidateNotices);
    defer(samples.clearDeferral);
    await service.check(samples.backgroundCheck);
    assert.equal(notices(), samples.expectedClearedDeferralNotices);
    assert.equal(service.snapshot().preferences.value.deferredVersion, null);
    const current = service.snapshot().preferences;
    service.setPreferences({
      expectedRevision: current.revision,
      value: { ...current.value, channel: samples.channel }
    });
    await service.check();
    assert.equal(service.snapshot().candidate, null);
    assert.equal(service.snapshot().status, samples.expectedStatus);
    releases = [updateRelease(samples.stableCandidateVersion), ...releases];
    await service.check();
    assert.equal(service.snapshot().candidate.version, samples.expectedStableCandidate);
    defer(samples.stableDeferredVersion);
    assert.equal(service.snapshot().preferences.value.deferredVersion, samples.expectedStableDeferredVersion);
  } finally {
    service.dispose();
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-application"), async () => {
  const samples = testData.settingsUpdateApplication;
  const directory = mkdtempSync(join(tmpdir(), samples.temporaryScope));
  const storage = openStorage(directory);
  const fixture = signedUpdateFixture();
  const msi = signedUpdateFixture(samples.targetPlatform, samples.msiExtension);
  fixture.release.assets.push(msi.release.assets[0]);
  const executable = join(directory, samples.executableName);
  writeFileSync(executable, samples.installedExecutableContent);
  writeFileSync(join(directory, samples.uninstallerName), samples.uninstallerContent);
  const calls = [];
  const logs = [];
  let failBackup = false;
  let transfers = 0;
  const installer = createUpdateInstaller({
    platform: samples.platform,
    arch: samples.arch,
    current: samples.current,
    executable,
    root: join(directory, samples.stagingDirectory),
    publicKey: fixture.publicKey,
    acceptedLicence: () => fixtureLicence,
    relaunch: (path, args) => {
      assert.equal(readFileSync(path, "utf8"), samples.expectedInstallerPayload);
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
    notes: createReleaseNotes(storage.settings, samples.notesVersion, () => samples.releaseDocument),
    request: async (url) => {
      if (String(url).startsWith(RELEASE_API)) return Response.json([fixture.release]);
      if (String(url) === fixture.signature.url) return new Response(fixture.proof);
      if (String(url) === fixture.asset.url || String(url) === msi.asset.url) {
        transfers += 1;
        return new Response(samples.installerPayload);
      }
      throw new ApplicationFailure(samples.unexpectedRequestFailure());
    },
    openRelease: async () => undefined,
    downloadRoot: () => join(directory, samples.downloadsDirectory),
    backup: () => {
      calls.push(samples.backupCall);
      if (failBackup) throw new ApplicationFailure(samples.backupFailure());
      return storage.backup();
    },
    revealDownload: (path) => {
      assert.ok(readdirSync(path).includes(fixture.asset.name));
      assert.ok(readdirSync(path).includes(msi.asset.name));
      calls.push(samples.revealCall);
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
    assert.deepEqual(calls, samples.expectedRevealCalls());
    calls.length = samples.clearedCallCount;
    const automatic = service.snapshot().preferences;
    service.setPreferences({
      expectedRevision: automatic.revision,
      value: { ...automatic.value, automaticInstall: samples.automaticInstall, applyTiming: samples.applyTiming }
    });
    await service.check();
    assert.equal(service.snapshot().application.phase, samples.expectedPhaseReserved);
    assert.ok(!logs.includes(samples.reservationLog));
    assert.deepEqual(calls, samples.expectedNoInstallerCalls());
    assert.equal(service.cancelApplication(), true);
    assert.equal(service.snapshot().application.phase, samples.expectedPhase);
    assert.equal(storage.settings.read(SETTING_KEYS.updateReservation), null);
    await service.check();
    assert.equal(service.snapshot().application.phase, samples.expectedPhaseReserved);
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.snapshot().application.phase, samples.expectedPhaseReserved);
    service.beginShutdown(samples.cancelledShutdown);
    assert.equal(service.prepareRestart(), null);
    assert.deepEqual(calls, samples.expectedNoInstallerCalls());
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.beginRestart(), true);
    assert.equal(service.prepareRestart(new ApplicationFailure(samples.restartFailure())), null);
    assert.deepEqual(calls, samples.expectedNoInstallerCalls());
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.beginRestart(), true);
    failBackup = true;
    assert.equal(service.prepareRestart(), null);
    assert.deepEqual(calls, samples.expectedFailedBackupCalls());
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    service.beginShutdown(samples.confirmedShutdown);
    assert.equal(service.snapshot().application.phase, samples.expectedPhaseApplying);
    failBackup = false;
    const reserved = storage.settings.read(SETTING_KEYS.updateReservation);
    const launch = service.prepareRestart(undefined, samples.restartWithoutForceRun);
    assert.equal(typeof launch, samples.expectedLaunchCallbackType);
    assert.deepEqual(calls, samples.expectedRepeatedBackupCalls());
    launch();
    assert.deepEqual(calls, samples.expectedInstallerLaunchCalls());
    assert.deepEqual(storage.settings.read(SETTING_KEYS.updateReservation), reserved);
    installer.launch(installer.restore(reserved));
    assert.deepEqual(calls.at(samples.lastCallIndex), samples.expectedForcedLaunchArguments());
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
    assert.ok(logs.includes(samples.appliedLog));
  } finally {
    service.dispose();
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-cache"), async () => {
  const samples = testData.settingsUpdateCache;
  const directory = mkdtempSync(join(tmpdir(), samples.temporaryScope));
  try {
    const storageRoot = join(directory, samples.cacheDirectory);
    const legacyRoot = join(directory, samples.downloadsDirectory);
    const fixture = signedUpdateFixture();
    const msi = signedUpdateFixture(samples.targetPlatform, samples.targetExtension);
    const assets = [fixture.asset, msi.asset];
    let transfers = 0;
    const request = async () => {
      transfers += 1;
      return new Response(samples.installerPayload);
    };
    for (let startup = 0; startup < 3; startup += 1) {
      pruneUpdateCache(storageRoot, samples.installedVersion);
      const cache = updateCacheDirectory(storageRoot, fixture.version);
      for (const asset of assets) await cachedAsset(request, asset, cache, new AbortController().signal, () => undefined, () => undefined);
      assert.deepEqual(readdirSync(cache).sort(), assets.map((asset) => asset.name).sort());
    }
    assert.equal(transfers, samples.expectedTransfers);
    const obsolete = join(legacyRoot, samples.obsoleteCacheDirectory);
    const unrelated = join(legacyRoot, samples.retainedCacheDirectory);
    mkdirSync(obsolete, { recursive: true });
    mkdirSync(unrelated, { recursive: true });
    writeFileSync(join(obsolete, msi.asset.name), samples.existingInstallerContent);
    writeFileSync(join(unrelated, samples.unrelatedFileName), samples.unrelatedFileContent);
    removeLegacyDownloads(legacyRoot, samples.platform, samples.architecture);
    assert.deepEqual(readdirSync(legacyRoot), samples.expectedRetainedCacheEntries());
    pruneUpdateCache(storageRoot, fixture.version);
    assert.deepEqual(readdirSync(storageRoot), samples.expectedEmptyLegacyEntries());
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-appimage"), () => {
  const samples = testData.settingsUpdateAppimage;
  const directory = mkdtempSync(join(realpathSync(tmpdir()), samples.temporaryScope));
  try {
    const fixture = signedUpdateFixture(samples.targetPlatform);
    const appImage = join(directory, samples.installedImageName);
    const path = join(directory, fixture.asset.name);
    writeFileSync(appImage, samples.installedImageContent, { mode: 0o755 });
    writeFileSync(path, samples.downloadedImageContent);
    let failLaunch = true;
    let relaunches = 0;
    const installer = createUpdateInstaller({
      platform: samples.platform,
      arch: samples.arch,
      current: samples.current,
      executable: appImage,
      appImage,
      root: join(directory, samples.stagingDirectory),
      publicKey: fixture.publicKey,
      acceptedLicence: () => fixtureLicence,
      relaunch: (file) => {
        assert.equal(file, appImage);
        relaunches += 1;
        if (failLaunch) throw new ApplicationFailure(samples.applyFailure());
      }
    });
    const reserved = installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: fixture.proof });
    const update = installer.restore(reserved);
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(appImage, "utf8"), samples.expectedOriginalImage);
    failLaunch = false;
    installer.launch(update);
    assert.equal(readFileSync(appImage, "utf8"), samples.expectedUpdatedImage);
    assert.equal(relaunches, samples.expectedRelaunches);
    writeFileSync(appImage, samples.installedImageContent);
    installer.launch(update, samples.launchWithoutForceRun);
    assert.equal(readFileSync(appImage, "utf8"), samples.expectedUpdatedImage);
    assert.equal(relaunches, samples.expectedRelaunches);
    assert.ok(readdirSync(directory).some((entry) => entry.startsWith(RELEASE_SOURCE.reservationPrefix) && readFileSync(join(directory, entry, `current.AppImage${RELEASE_SOURCE.appImageRollbackSuffix}`), "utf8") === "old"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-pkg"), () => {
  const samples = testData.settingsUpdatePkg;
  const directory = mkdtempSync(join(realpathSync(tmpdir()), samples.temporaryScope));
  try {
    const fixture = signedUpdateFixture(samples.targetPlatform);
    const current = samples.current;
    const bundle = join(directory, samples.installedBundleName);
    const executable = join(bundle, samples.bundleContentsDirectory, samples.bundleExecutablesDirectory, samples.bundleExecutableName);
    const path = join(directory, fixture.asset.name);
    const calls = [];
    let rejectSignature = false;
    let rejectExpansion = false;
    let rejectRelaunch = false;
    let packageVersion = /** @type {string} */ (fixture.version);
    let accepted = fixtureLicence;
    let expansions = 0;

    function createBundle(destination, version, bytes) {
      mkdirSync(join(destination, samples.bundleContentsDirectory, samples.bundleExecutablesDirectory), { recursive: true });
      writeFileSync(join(destination, samples.bundleContentsDirectory, samples.propertyListName), JSON.stringify({ CFBundleIdentifier: samples.cFBundleIdentifier, CFBundleExecutable: samples.cFBundleExecutable, CFBundleShortVersionString: version }));
      writeFileSync(join(destination, samples.bundleContentsDirectory, samples.bundleExecutablesDirectory, samples.bundleExecutableName), bytes, { mode: 0o755 });
    }

    createBundle(bundle, current, samples.installedExecutableContent);
    writeFileSync(path, samples.downloadedPackageContent);
    const installer = createUpdateInstaller({
      platform: samples.platform,
      arch: samples.arch,
      current,
      executable,
      appImage: undefined,
      root: join(directory, samples.stagingDirectory),
      publicKey: fixture.publicKey,
      acceptedLicence: () => accepted,
      runTool: (tool, args) => {
        if (tool === "/usr/bin/plutil") return readFileSync(args[4], "utf8");
        if (tool === "/usr/sbin/pkgutil") {
          expansions += 1;
          assert.equal(args[0], samples.expectedExpansionArgument);
          assert.equal(readFileSync(args[1], "utf8"), samples.expectedPackageContent);
          if (rejectExpansion) throw new ApplicationFailure(samples.applyFailure());
          createBundle(join(args[2], samples.expandedPackageName, samples.payloadDirectory, samples.payloadBundleName), packageVersion, samples.updatedExecutableContent);
        } else if (tool === "/usr/bin/ditto") cpSync(args[0], args[1], { recursive: true });
        else {
          assert.equal(tool, samples.expectedTool);
          assert.deepEqual(args.slice(samples.signatureArgumentStart, samples.signatureArgumentEnd), samples.expectedSignatureArguments());
          if (rejectSignature) throw new ApplicationFailure(samples.applyFailure());
        }
        return samples.systemToolOutput;
      },
      relaunch: (file) => {
        calls.push(file);
        if (rejectRelaunch) throw new ApplicationFailure(samples.applyFailure());
      }
    });
    assert.equal(installer.canInstall(fixture.asset), true);
    assert.throws(() => installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: samples.signature }));
    const reservation = installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: fixture.proof });
    const update = installer.restore(reservation);
    accepted = { ...fixtureLicence, revision: samples.revision };
    assert.throws(() => installer.launch(update), (error) => error instanceof ApplicationFailure && error.error.id === "error.updates.licence");
    assert.equal(expansions, 0);
    assert.equal(readFileSync(executable, "utf8"), samples.expectedOriginalExecutable);
    accepted = fixtureLicence;

    rejectExpansion = true;
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(executable, "utf8"), samples.expectedOriginalExecutable);
    rejectExpansion = false;
    packageVersion = current;
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(executable, "utf8"), samples.expectedOriginalExecutable);
    packageVersion = fixture.version;
    rejectSignature = true;
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(executable, "utf8"), samples.expectedOriginalExecutable);
    rejectSignature = false;
    rejectRelaunch = true;
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(executable, "utf8"), samples.expectedOriginalExecutable);
    rejectRelaunch = false;
    installer.launch(update, samples.launchWithoutForceRun);
    assert.equal(readFileSync(executable, "utf8"), samples.expectedUpdatedExecutable);
    assert.deepEqual(calls, [executable]);
    assert.ok(readdirSync(directory).some((entry) => entry.startsWith(RELEASE_SOURCE.reservationPrefix) && readFileSync(join(directory, entry, samples.previousBundleName, samples.previousBundleContents, samples.previousBundleExecutables, samples.previousBundleExecutable), "utf8") === "old"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-msi"), () => {
  const samples = testData.settingsUpdateMsi;
  const directory = mkdtempSync(join(realpathSync(tmpdir()), samples.temporaryScope));
  try {
    const fixture = signedUpdateFixture(samples.targetPlatform, samples.targetExtension);
    const path = join(directory, fixture.asset.name);
    writeFileSync(path, samples.installerPayload);
    const registration = samples.registration();
    let registered = registration;
    const executable = samples.executable;
    const commands = [];

    function decodeCommand(file, args) {
      assert.equal(file, samples.expectedFile);
      assert.deepEqual(args.slice(samples.argumentStart, samples.encodedCommandBoundary), samples.expectedPowerShellArguments());
      const source = Buffer.from(args.at(samples.encodedCommandIndex), "base64").toString(samples.commandEncoding);
      const encoded = source.match(samples.encodedArgumentPattern())?.[1];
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
      root: join(directory, samples.stagingDirectory),
      publicKey: fixture.publicKey,
      acceptedLicence: () => fixtureLicence,
      systemRoot: samples.systemRoot,
      appRoot: requirePath(samples.scriptRoot),
      language: () => samples.language,
      runTool: (file, args) => {
        const { source, data } = decodeCommand(file, args);
        const { diagnostics, ...query } = data;
        assert.deepEqual(query, { name: samples.name, executable });
        assert.ok(diagnostics);
        assert.match(source, samples.expectedJsonConversion());
        assert.doesNotMatch(source, samples.expectedProcessLaunch());
        assert.match(source, samples.expectedProductEnumeration());
        assert.match(source, samples.expectedComponentLookup());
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
        assert.match(source, samples.expectedProcessLaunch());
        assert.match(source, samples.expectedQuietInstallArguments());
        assert.match(source, samples.expectedApplicationFolderArgument());
        assert.match(source, samples.expectedReinstallModeArgument());
        assert.match(source, samples.expectedWaitArgument());
        assert.match(source, samples.expectedHashVerification());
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
    installer.launch(update, samples.launchWithoutForceRun);
    installer.launch(update);
    assert.deepEqual(commands.map((entry) => entry.restart), samples.expectedLaunchModes());
    assert.deepEqual(commands.map((entry) => entry.context), samples.expectedRegistrationContexts());
    writeFileSync(update.path, samples.tamperedInstaller);
    assert.throws(() => installer.launch(update));
    assert.equal(commands.length, samples.expectedInvocationCount);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
