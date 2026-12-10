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

const root = compileSources(["config", "storage", "app/startup/updates"]);
const load = createRequire(import.meta.url);
const { openStorage } = load(join(root, "src/storage/entry.js"));
const { ApplicationFailure } = /** @type {typeof import("../../../../src/config/shared/messages/failure.js")} */ (load(join(root, "src/config/shared/messages/failure.js")));
const { selectRelease, compareProductVersions, RELEASE_WEB, artifactNames } = load(join(root, "src/config/settings/updates/release.js"));
const { listReleases, ReleaseRequestFailure } = /** @type {typeof import("../../../../src/app/startup/updates/acquisition/github.js")} */ (load(join(root, "src/app/startup/updates/acquisition/github.js")));
const { downloadAsset } = load(join(root, "src/app/startup/updates/acquisition/download.js"));
const { cachedAsset, updateCacheDirectory, pruneUpdateCache, removeLegacyDownloads } = load(join(root, "src/app/startup/updates/acquisition/cache.js"));
const { createReleaseNotes } = load(join(root, "src/app/startup/updates/notes.js"));
const fixtureDigest = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

function updateRelease(version, arch = "x64") {
  const name = `Ousia-${version}-Windows-${arch}.exe`;
  return {
    tag_name: `v${version}`,
    draft: false,
    prerelease: version.includes("-rc."),
    assets: [
      { name, state: "uploaded", size: 3, digest: `sha256:${fixtureDigest}`, browser_download_url: `${RELEASE_WEB}/download/v${version}/${name}` }
    ]
  };
}

test(messages.logText("test.settings.update-selection"), () => {
  const releases = [
    updateRelease("0.1.1-rc.4.9"),
    updateRelease("0.1.1-rc.4.14"),
    updateRelease("0.1.1-rc.4.15", "arm64"),
    { ...updateRelease("0.1.1-rc.5"), draft: true },
    updateRelease("0.1.0")
  ];

  assert.equal(compareProductVersions("0.1.1-rc.4.10", "0.1.1-rc.4.9"), 1);
  assert.equal(selectRelease(releases, "0.1.1-rc.4.13", "rc", "win32", "x64")?.version, "0.1.1-rc.4.14");
  assert.equal(selectRelease(releases, "0.1.1-rc.4.13", "stable", "win32", "x64"), null);
  assert.equal(selectRelease([...releases, updateRelease("0.1.1")], "0.1.1-rc.4.13", "stable", "win32", "x64")?.version, "0.1.1");
  assert.equal(selectRelease(releases, "0.1.1-rc.4.14", "rc", "win32", "x64"), null);

  const mixed = [...releases, updateRelease("0.1.1")];
  assert.equal(selectRelease(mixed, "0.1.1-rc.4.13", "rc", "win32", "x64")?.version, "0.1.1-rc.4.14");
  assert.equal(selectRelease(mixed, "0.1.1-rc.4.13", "all", "win32", "x64")?.version, "0.1.1");
  assert.equal(selectRelease([...mixed, updateRelease("0.1.2-rc.1")], "0.1.1-rc.4.13", "all", "win32", "x64")?.version, "0.1.2-rc.1");
  assert.equal(selectRelease([updateRelease("0.1.1")], "0.1.1-rc.4.13", "rc", "win32", "x64"), null);
  assert.equal(selectRelease(mixed, "0.1.1", "all", "win32", "x64"), null);

  assert.ok(compareProductVersions("0.1.1-rc.5.3", "0.1.1-rc.5.2") > 0);
  assert.equal(selectRelease([updateRelease("0.1.1-rc.5.3")], "0.1.1-rc.5.2", "all", "win32", "x64")?.version, "0.1.1-rc.5.3");
  assert.equal(compareProductVersions("0.1.1-rc.5", "0.1.1-rc.4.13"), 1);
  assert.ok(compareProductVersions("0.1.1-rc.5.1", "0.1.1-rc.5") > 0);

  assert.ok(compareProductVersions("0.1.1-rc.5.2", "0.1.1-rc.5.1") > 0);
  assert.equal(selectRelease([updateRelease("0.1.1-rc.5.2")], "0.1.1-rc.5.1", "rc", "win32", "x64")?.version, "0.1.1-rc.5.2");
  assert.equal(selectRelease([updateRelease("0.1.1-rc.5.1")], "0.1.1-rc.5", "rc", "win32", "x64")?.version, "0.1.1-rc.5.1");
  assert.equal(selectRelease([updateRelease("0.1.1-rc.5.1")], "0.1.1-rc.5", "stable", "win32", "x64"), null);

  assert.equal(selectRelease([...releases.filter((release) => !release.draft), updateRelease("0.1.1-rc.5")], "0.1.1-rc.4.13", "rc", "win32", "x64")?.version, "0.1.1-rc.5");
  assert.equal(selectRelease([...releases, updateRelease("0.1.1-rc.5")], "0.1.1-rc.5", "rc", "win32", "x64"), null);
});

test(messages.logText("test.settings.update-discovery"), async () => {
  const pages = [];
  const releases = await listReleases(async (url) => {
    pages.push(url.searchParams.get("page"));
    return Response.json([pages.length], { headers: pages.length === 1 ? { link: '<https://api.github.com/example>; rel="next"' } : {} });
  }, new AbortController().signal);

  assert.deepEqual(pages, ["1", "2"]);
  assert.deepEqual(releases, [1, 2]);

  await assert.rejects(listReleases(async () => new Response(null, {
    status: 429,
    headers: { "retry-after": "3600" }
  }), new AbortController().signal), (error) => error instanceof ReleaseRequestFailure && error.retryAt !== null && error.retryAt >= Date.now() + 3599000);
});

test(messages.logText("test.settings.update-acquisition"), async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-update-test-"));
  try {
    const asset = selectRelease([updateRelease("0.1.1-rc.4.14")], "0.1.1-rc.4.13", "rc", "win32", "x64").assets[0];
    const signal = new AbortController().signal;

    const path = await downloadAsset(async () => new Response("abc"), asset, directory, signal, () => {}, () => {});
    assert.equal(readFileSync(path, "utf8"), "abc");

    await assert.rejects(downloadAsset(async () => new Response("abd"), asset, directory, signal, () => {}, () => {}));
    await assert.rejects(downloadAsset(async () => new Response(null, {
      status: 302,
      headers: { location: "https://example.invalid/artifact" }
    }), asset, directory, signal, () => {}, () => {}));

    const controller = new AbortController();
    controller.abort();
    await assert.rejects(downloadAsset(async () => new Response("abc"), asset, directory, controller.signal, () => {}, () => {}));
    assert.equal(readdirSync(directory).length, 1);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-notes-acknowledgement"), () => {
  let recorded = "0.1.1-rc.4.13";
  const notes = createReleaseNotes({
    read: () => recorded,
    write: (_, version) => {
      recorded = version;
    }
  }, "0.1.1-rc.4.14", () => "# [v0.1.1-rc.4.14] Fixture");

  assert.equal(notes.startup(true).version, "0.1.1-rc.4.14");
  notes.markSeen();
  assert.equal(notes.startup(true), null);

  recorded = "0.1.1-rc.4.13";
  assert.equal(notes.startup(false), null);
  assert.equal(recorded, "0.1.1-rc.4.14");
});

test(messages.logText("test.settings.update-notes-document"), () => {
  const { releaseNotesDocument, releaseNotesPath } = load(join(root, "src/config/settings/updates/release.js"));
  const title = "[v0.1.1-rc.5 – v0.1.1-rc.5.1] Fixture";
  const body = "\r\n## Changes\r\n\r\n- First change\r\n";

  assert.equal(releaseNotesPath("0.1.1-rc.4.10"), "docs/releases/v0.1.1-rc.4.10.md");
  assert.deepEqual(releaseNotesDocument(`# ${title}\r\n${body}`), { title, body });
  assert.deepEqual(releaseNotesDocument(`# ${title}`), { title, body: "" });

  let recorded = "0.1.1-rc.5";
  const notes = createReleaseNotes({
    read: () => recorded,
    write: (_, version) => {
      recorded = version;
    }
  }, "0.1.1-rc.5.1", () => `# ${title}\r\n${body}`);

  assert.deepEqual(notes.startup(true), notes.current());
  assert.deepEqual(releaseNotesDocument(notes.current().body), { title, body });
  notes.markSeen();
  assert.equal(recorded, "0.1.1-rc.5.1");
  assert.equal(notes.startup(true), null);
});

test(messages.logText("test.settings.update-notes-rendering"), async () => {
  const source = readFileSync(requirePath("src/ui/components/overlays/release-notes.tsx"), "utf8");
  const jsxCompilerOptions = { ...compilerOptions, jsx: ts.JsxEmit.ReactJSX };
  const { outputText } = ts.transpileModule(source, { compilerOptions: jsxCompilerOptions });

  const imports = { "../../../config/settings/updates/release": load(join(root, "src/config/settings/updates/release.js")), micromark: await import("micromark") };
  const moduleExports = { ReleaseNotesDialog: undefined };
  compileFunction(outputText, ["exports", "require"])(moduleExports, (name) => Object.hasOwn(imports, name) ? imports[name] : load(name));

  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");

  const version = "0.1.1-rc.5.1";
  const title = `[v${version}] Fixture`;
  const body = [`# ${title}`, "", "## Changes", "", "- **Bold** and `code`", "- *Emphasis*", "", "1. Numbered", "", "<script>alert(1)</script>", "", "[Unsafe](javascript:alert(1))"].join("\n");
  const props = {
    notes: { version, body },
    text: ({ id }) => id,
    acknowledge: () => {}
  };

  const html = renderToStaticMarkup(createElement(moduleExports.ReleaseNotesDialog, props));

  assert.match(html, /<dialog[^>]*aria-labelledby="[^"]+"/u);
  assert.match(html, /<h1[^>]*>\[v0\.1\.1-rc\.5\.1\] Fixture<\/h1>/u);
  assert.equal(html.split(title).length, 2);
  assert.doesNotMatch(html, /ui\.updates\.notes\.current/u);
  assert.match(html, /<h2>Changes<\/h2>/u);
  assert.match(html, /<ul>\s*<li><strong>Bold<\/strong> and <code>code<\/code><\/li>\s*<li><em>Emphasis<\/em><\/li>\s*<\/ul>/u);
  assert.match(html, /<ol>\s*<li>Numbered<\/li>\s*<\/ol>/u);
  assert.match(html, /&lt;script&gt;/u);
  assert.doesNotMatch(html, /<script|href="javascript:/iu);
  assert.match(html, /<\/article><div class="release-notes-actions"><button[^>]*>ui\.updates\.notes\.close<\/button>/u);
});

const { restoreBackup } = load(join(root, "src/storage/entry.js"));
const { STORAGE_PATHS, SETTING_KEYS } = load(join(root, "src/config/storage/paths.js"));
const { UPDATE_PREFERENCES, DEFAULT_UPDATE_PREFERENCES } = load(join(root, "src/config/settings/updates/preferences.js"));
const { createUpdateInstaller } = load(join(root, "src/app/startup/updates/installation/installer.js"));
const { createUpdateService } = load(join(root, "src/app/startup/updates/service.js"));
const { verifyReleaseSignature } = load(join(root, "src/app/startup/updates/installation/authenticity.js"));
const { RELEASE_SOURCE, RELEASE_API } = load(join(root, "src/config/settings/updates/release.js"));

test(messages.logText("test.settings.update-backup"), () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-update-backup-"));
  const source = join(directory, "source");
  mkdirSync(source);
  const storage = openStorage(source);
  try {
    const record = storage.files.commit({ kind: "fixture", origin: "fixture", data: Buffer.from("backup content") });
    storage.settings.writeWithFiles("backup-fixture", { saved: 17 }, new Map([
      ["fixture", record.id]
    ]));
    const snapshot = storage.backup();
    storage.settings.write("backup-fixture", { saved: 23 });
    const restored = restoreBackup(snapshot, directory);
    const recovered = openStorage(restored);
    try {
      assert.deepEqual(recovered.settings.read("backup-fixture"), { saved: 17 });
      assert.equal(recovered.settings.references("backup-fixture").get("fixture"), record.id);
      assert.equal(recovered.files.read(record.id).toString(), "backup content");
      assert.equal(recovered.fileRoot(), join(restored, STORAGE_PATHS.files));
      assert.deepEqual(storage.settings.read("backup-fixture"), { saved: 23 });
    } finally {
      recovered.close();
    }
    writeFileSync(join(snapshot, STORAGE_PATHS.files, record.relative_path), "tampered");
    assert.throws(() => restoreBackup(snapshot, directory));
    assert.deepEqual(storage.settings.read("backup-fixture"), { saved: 23 });
    writeFileSync(join(storage.fileRoot(), record.relative_path), "tampered");
    assert.throws(() => storage.backup());
  } finally {
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-preferences-migration"), () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-update-preferences-"));
  const storage = openStorage(directory);
  try {
    const { backupBeforeUpdate, applyTiming, automaticInstall, ...fields } = DEFAULT_UPDATE_PREFERENCES;
    const previous = { ...fields, automaticDownload: automaticInstall };
    storage.settings.write(SETTING_KEYS.updatePreferences, {
      version: 1,
      revision: 7,
      value: { ...previous, channel: "rc", automaticCheck: true }
    });
    const migrated = storage.settings.readVersioned(UPDATE_PREFERENCES);
    assert.equal(migrated.revision, 7);
    assert.equal(migrated.value.automaticCheck, true);
    assert.equal(migrated.version, 5);
    assert.equal(migrated.value.channel, "all");
    assert.equal(migrated.value.backupBeforeUpdate, backupBeforeUpdate);
    assert.equal(migrated.value.applyTiming, "manual");
    storage.settings.writeVersioned(UPDATE_PREFERENCES, migrated.revision, { ...migrated.value, backupBeforeUpdate: false, applyTiming: "restart" });
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.applyTiming, "restart");
    storage.settings.write(SETTING_KEYS.updatePreferences, {
      version: 2,
      revision: 9,
      value: { ...previous, channel: "stable", backupBeforeUpdate: false }
    });
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.backupBeforeUpdate, false);
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.applyTiming, "manual");
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.channel, "stable");
    const legacy = { ...previous, backupBeforeUpdate, applyTiming, channel: "rc", deferredVersion: "0.1.1-rc.5.2", interval: "weekly", automaticCheck: true };
    storage.settings.write(SETTING_KEYS.updatePreferences, { version: 3, revision: 11, value: legacy });
    assert.deepEqual(storage.settings.readVersioned(UPDATE_PREFERENCES), {
      version: 5,
      revision: 11,
      value: { ...fields, backupBeforeUpdate, applyTiming, automaticInstall, channel: "all", deferredVersion: legacy.deferredVersion, interval: legacy.interval, automaticCheck: true }
    });
    const updated = storage.settings.writeVersioned(UPDATE_PREFERENCES, 11, { ...storage.settings.readVersioned(UPDATE_PREFERENCES).value, channel: "rc" });
    assert.equal(updated.value.channel, "rc");
    assert.deepEqual(storage.settings.readVersioned(UPDATE_PREFERENCES), updated);
  } finally {
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

const fixtureLicence = {
  revision: "fixture",
  digests: { en: "a".repeat(64), ja: "b".repeat(64) }
};

function signedUpdateFixture(platform = "win32", extension = platform === "win32" ? "exe" : platform === "darwin" ? "pkg" : "AppImage", licence = fixtureLicence) {
  const version = "0.1.1-rc.5";
  const name = artifactNames(platform, "x64", version).find((entry) => entry.endsWith(`.${extension}`));
  assert.ok(name);
  const asset = { name, size: 3, digest: fixtureDigest, url: `${RELEASE_WEB}/download/v${version}/${name}` };
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const payload = JSON.stringify({ version, name, size: asset.size, sha256: asset.digest, licence });
  const proof = JSON.stringify({ payload, signature: sign(null, Buffer.from(payload), privateKey).toString("base64") });
  const signature = { name: `${name}${RELEASE_SOURCE.signatureSuffix}`, size: Buffer.byteLength(proof), digest: createHash("sha256").update(proof).digest("hex"), url: `${asset.url}${RELEASE_SOURCE.signatureSuffix}` };
  const release = { tag_name: `v${version}`, draft: false, prerelease: true, assets: [asset, signature].map((file) => ({ name: file.name, state: "uploaded", size: file.size, digest: `sha256:${file.digest}`, browser_download_url: file.url })) };
  return { version, asset, proof, signature, release, publicKey: publicKey.export({ type: "spki", format: "pem" }).toString() };
}

test(messages.logText("test.settings.update-authentication"), () => {
  const fixture = signedUpdateFixture();
  verifyReleaseSignature(fixture.version, fixture.asset, fixture.proof, fixture.publicKey);
  assert.throws(() => verifyReleaseSignature("0.1.1-rc.6", fixture.asset, fixture.proof, fixture.publicKey));
  assert.throws(() => verifyReleaseSignature(fixture.version, { ...fixture.asset, digest: "0".repeat(64) }, fixture.proof, fixture.publicKey));
  assert.throws(() => verifyReleaseSignature(fixture.version, fixture.asset, fixture.proof, signedUpdateFixture().publicKey));
  for (const licence of [
    { ...fixtureLicence, revision: "revised" },
    {
      ...fixtureLicence,
      digests: { ...fixtureLicence.digests, ja: "c".repeat(64) }
    }
  ]) {
    const revised = signedUpdateFixture("win32", "exe", licence);
    const installer = createUpdateInstaller({
      platform: "win32",
      arch: "x64",
      current: "0.1.1-rc.4.13",
      executable: "unused",
      appImage: undefined,
      root: "unused",
      publicKey: revised.publicKey,
      acceptedLicence: () => fixtureLicence,
      relaunch: () => assert.fail()
    });
    const update = { version: revised.version, asset: revised.asset, signature: revised.proof, path: "unused" };
    assert.deepEqual(verifyReleaseSignature(revised.version, revised.asset, revised.proof, revised.publicKey), licence);
    assert.equal(installer.licenceCompatible(update), false);
    assert.throws(() => installer.reserve(update), (error) => error instanceof ApplicationFailure && error.error.id === "error.updates.licence");
    assert.throws(() => installer.launch(update), (error) => error instanceof ApplicationFailure && error.error.id === "error.updates.licence");
  }
  const candidate = selectRelease([fixture.release], "0.1.1-rc.4.13", "rc", "win32", "x64");
  assert.deepEqual(candidate.assets[0].signature, fixture.signature);
});

test(messages.logText("test.settings.update-controls"), () => {
  const calls = [];
  const jsx = (type, props) => typeof type === "function" ? type(props) : { type, props };
  const runtime = { jsx, jsxs: jsx, Fragment: Symbol() };
  const memo = (component) => ({ type: component });
  const preferences = load(join(root, "src/config/settings/updates/preferences.js"));
  const release = load(join(root, "src/config/settings/updates/release.js"));
  const updateState = load(join(root, "src/config/settings/updates/state.js"));
  const { INITIAL_UPDATE_SNAPSHOT } = updateState;
  const navigation = load(join(root, "src/config/ui/navigation/navigation.js"));
  const controls = { UpdateSelect: undefined, UpdateSwitch: undefined, UpdateSettingLabel: undefined };
  const moduleExports = { UpdateSettings: undefined };

  function compile(path, output, imports) {
    const { outputText } = ts.transpileModule(readFileSync(requirePath(path), "utf8"), {
      compilerOptions: { ...compilerOptions, jsx: ts.JsxEmit.ReactJSX }
    });
    compileFunction(outputText, ["exports", "require"])(output, (name) => name === "react/jsx-runtime" ? runtime : imports[name]);
  }

  function nodes(node) {
    if (Array.isArray(node)) return node.flatMap(nodes);
    if (!node || typeof node !== "object") return [];
    return [node, ...nodes(node.props?.children)];
  }

  compile("src/ui/pages/settings/updates/controls.tsx", controls, {
    "../../../../config/settings/updates/preferences": preferences,
    "../../../components/settings/setting-timing": {
      SettingTiming: (props) => ({ type: "timing", props })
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
    const value = { ...DEFAULT_UPDATE_PREFERENCES, automaticCheck, deferredVersion, interval: "weekly", automaticInstall: ready };
    const updates = {
      ...INITIAL_UPDATE_SNAPSHOT,
      supported: true,
      candidate,
      download: ready ? { ...INITIAL_UPDATE_SNAPSHOT.download, status: "ready" } : INITIAL_UPDATE_SNAPSHOT.download,
      application: reserved ? { ...INITIAL_UPDATE_SNAPSHOT.application, phase: "reserved" } : INITIAL_UPDATE_SNAPSHOT.application,
      preferences: { version: UPDATE_PREFERENCES.version, revision: 5, value }
    };
    return nodes(moduleExports.UpdateSettings.type({
      updates,
      busy,
      text: ({ id, params }) => params?.version ? `${id}:${params.version}` : id
    }));
  }

  const candidate = selectRelease([updateRelease("0.1.1-rc.5.3")], "0.1.1-rc.5.2", "all", "win32", "x64");
  const interval = (tree) => tree.find((node) => node.props.id === "update-interval").props;
  const action = (tree, text) => tree.find((node) => node.type === "button" && node.props.children === text)?.props;
  const off = render(false, null);
  assert.equal(interval(off).disabled, true);
  assert.equal(interval(off).value, "weekly");
  assert.equal(action(off, "ui.updates.check.now").disabled, false);
  assert.equal(action(off, "ui.updates.defer.unavailable").disabled, true);
  const on = render(true, candidate);
  assert.equal(interval(on).disabled, false);
  assert.equal(interval(on).value, "weekly");
  assert.equal(interval(render(true, candidate, null, true)).disabled, true);
  const channel = on.find((node) => node.props.id === "update-channel");
  assert.deepEqual(channel.props.children.map((entry) => entry.props.value), ["stable", "rc", "all"]);
  const current = action(on, "ui.updates.defer.action:0.1.1-rc.5.3");
  assert.equal(current.disabled, false);
  current.onClick();
  assert.equal(calls.at(-1).expectedRevision, 5);
  assert.equal(calls.at(-1).value.deferredVersion, "0.1.1-rc.5.3");
  const deferred = render(false, candidate, "0.1.1-rc.5.2");
  assert.equal(action(deferred, "ui.updates.defer.action:0.1.1-rc.5.3").disabled, false);
  action(deferred, "ui.updates.defer.clear:0.1.1-rc.5.2").onClick();
  assert.equal(calls.at(-1).value.deferredVersion, null);
  assert.equal(action(render(false, null, "0.1.1-rc.5.2"), "ui.updates.defer.clear:0.1.1-rc.5.2").disabled, false);
  assert.equal(action(render(false, candidate, "0.1.1-rc.5.3"), "ui.updates.defer.action:0.1.1-rc.5.3"), undefined);
  const unavailable = render(false, candidate, null, false, true);
  assert.ok(unavailable.some((node) => node.type === "timing" && node.props.details?.includes("ui.updates.apply.unavailable")));
  assert.ok(!unavailable.some((node) => node.props.children === "ui.updates.apply.unavailable"));
  const reserved = render(false, candidate, null, false, true, true);
  assert.ok(reserved.some((node) => node.props.children === "ui.updates.apply.reserved"));
  assert.equal(action(reserved, "ui.updates.apply.cancel").disabled, false);
});

test(messages.logText("test.settings.update-deferral"), async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-update-deferral-"));
  const storage = openStorage(directory);
  const logs = [];
  let releases = [updateRelease("0.1.1-rc.5.2")];
  const dependencies = {
    current: "0.1.1-rc.5.1",
    platform: "win32",
    arch: "x64",
    supported: true,
    settings: storage.settings,
    notes: createReleaseNotes(storage.settings, "0.1.1-rc.5.1", () => "# [v0.1.1-rc.5.1] Fixture"),
    request: async (url) => String(url).startsWith(RELEASE_API) ? Response.json(releases) : new Response("abc"),
    installer: createUpdateInstaller({
      platform: "win32",
      arch: "x64",
      current: "0.1.1-rc.5.1",
      executable: join(directory, "Ousia.exe"),
      root: join(directory, "staged"),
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
    assert.throws(() => defer("0.1.1-rc.5.2"));
    await service.check(false);
    assert.equal(service.snapshot().candidate.version, "0.1.1-rc.5.2");
    assert.equal(notices(), 1);
    await service.check(false);
    assert.equal(notices(), 1);
    defer("0.1.1-rc.5.2");
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.snapshot().preferences.value.deferredVersion, "0.1.1-rc.5.2");
    await service.check(false);
    assert.equal(notices(), 1);
    assert.equal(service.snapshot().candidate.version, "0.1.1-rc.5.2");
    await service.check();
    assert.equal(notices(), 2);
    releases = [updateRelease("0.1.1-rc.5.3"), ...releases];
    await service.check(false);
    assert.equal(notices(), 3);
    assert.equal(service.snapshot().candidate.version, "0.1.1-rc.5.3");
    defer("0.1.1-rc.5.3");
    assert.equal(service.snapshot().preferences.value.deferredVersion, "0.1.1-rc.5.3");
    await service.check(false);
    assert.equal(notices(), 3);
    defer(null);
    await service.check(false);
    assert.equal(notices(), 4);
    assert.equal(service.snapshot().preferences.value.deferredVersion, null);
    const current = service.snapshot().preferences;
    service.setPreferences({
      expectedRevision: current.revision,
      value: { ...current.value, channel: "stable" }
    });
    await service.check();
    assert.equal(service.snapshot().candidate, null);
    assert.equal(service.snapshot().status, "upToDate");
    releases = [updateRelease("0.1.1"), ...releases];
    await service.check();
    assert.equal(service.snapshot().candidate.version, "0.1.1");
    defer("0.1.1");
    assert.equal(service.snapshot().preferences.value.deferredVersion, "0.1.1");
  } finally {
    service.dispose();
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-application"), async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-update-application-"));
  const storage = openStorage(directory);
  const fixture = signedUpdateFixture();
  const msi = signedUpdateFixture("win32", "msi");
  fixture.release.assets.push(msi.release.assets[0]);
  const executable = join(directory, "Ousia.exe");
  writeFileSync(executable, "old");
  writeFileSync(join(directory, "Uninstall Ousia.exe"), "uninstaller");
  const calls = [];
  const logs = [];
  let failBackup = false;
  let transfers = 0;
  const installer = createUpdateInstaller({
    platform: "win32",
    arch: "x64",
    current: "0.1.1-rc.4.13",
    executable,
    root: join(directory, "staged"),
    publicKey: fixture.publicKey,
    acceptedLicence: () => fixtureLicence,
    relaunch: (path, args) => {
      assert.equal(readFileSync(path, "utf8"), "abc");
      calls.push(args);
    }
  });
  const dependencies = {
    current: "0.1.1-rc.4.13",
    platform: "win32",
    arch: "x64",
    supported: true,
    settings: storage.settings,
    installer,
    notes: createReleaseNotes(storage.settings, "0.1.1-rc.4.13", () => "# [v0.1.1-rc.4.13] Fixture"),
    request: async (url) => {
      if (String(url).startsWith(RELEASE_API)) return Response.json([fixture.release]);
      if (String(url) === fixture.signature.url) return new Response(fixture.proof);
      if (String(url) === fixture.asset.url || String(url) === msi.asset.url) {
        transfers += 1;
        return new Response("abc");
      }
      throw new ApplicationFailure({ id: "error.updates.unavailable" });
    },
    openRelease: async () => undefined,
    downloadRoot: () => join(directory, "downloads"),
    backup: () => {
      calls.push("backup");
      if (failBackup) throw new ApplicationFailure({ id: "error.storage.backup" });
      return storage.backup();
    },
    revealDownload: (path) => {
      assert.ok(readdirSync(path).includes(fixture.asset.name));
      assert.ok(readdirSync(path).includes(msi.asset.name));
      calls.push("reveal");
    },
    changed: () => undefined,
    log: (message) => logs.push(message.id)
  };
  let service = createUpdateService(dependencies);
  try {
    service.start();
    await service.check();
    assert.equal(service.snapshot().application.capability, "restart");
    assert.equal(service.snapshot().application.phase, "idle");
    await service.revealDownload();
    assert.deepEqual(calls, ["reveal"]);
    calls.length = 0;
    const automatic = service.snapshot().preferences;
    service.setPreferences({
      expectedRevision: automatic.revision,
      value: { ...automatic.value, automaticInstall: true, applyTiming: "restart" }
    });
    await service.check();
    assert.equal(service.snapshot().application.phase, "reserved");
    assert.ok(!logs.includes("log.updates.apply.reserved"));
    assert.deepEqual(calls, []);
    assert.equal(service.cancelApplication(), true);
    assert.equal(service.snapshot().application.phase, "idle");
    assert.equal(storage.settings.read(SETTING_KEYS.updateReservation), null);
    await service.check();
    assert.equal(service.snapshot().application.phase, "reserved");
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.snapshot().application.phase, "reserved");
    service.beginShutdown(false);
    assert.equal(service.prepareRestart(), null);
    assert.deepEqual(calls, []);
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.beginRestart(), true);
    assert.equal(service.prepareRestart(new ApplicationFailure({ id: "error.runtime.process" })), null);
    assert.deepEqual(calls, []);
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.beginRestart(), true);
    failBackup = true;
    assert.equal(service.prepareRestart(), null);
    assert.deepEqual(calls, ["backup"]);
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    service.beginShutdown(true);
    assert.equal(service.snapshot().application.phase, "applying");
    failBackup = false;
    const reserved = storage.settings.read(SETTING_KEYS.updateReservation);
    const launch = service.prepareRestart(undefined, false);
    assert.equal(typeof launch, "function");
    assert.deepEqual(calls, ["backup", "backup"]);
    launch();
    assert.deepEqual(calls, [
      "backup",
      "backup",
      ["--updated", "/S"]
    ]);
    assert.deepEqual(storage.settings.read(SETTING_KEYS.updateReservation), reserved);
    installer.launch(installer.restore(reserved));
    assert.deepEqual(calls.at(-1), ["--updated", "/S", "--force-run"]);
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    await service.check();
    assert.equal(service.snapshot().application.phase, "idle");
    assert.equal(service.snapshot().download.status, "ready");
    assert.equal(transfers, 2);
    service.dispose();
    service = createUpdateService({ ...dependencies, current: fixture.version });
    service.start();
    assert.ok(logs.includes("log.updates.applied"));
  } finally {
    service.dispose();
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-cache"), async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-update-cache-"));
  try {
    const storageRoot = join(directory, "cache");
    const legacyRoot = join(directory, "Downloads");
    const fixture = signedUpdateFixture();
    const msi = signedUpdateFixture("win32", "msi");
    const assets = [fixture.asset, msi.asset];
    let transfers = 0;
    const request = async () => {
      transfers += 1;
      return new Response("abc");
    };
    for (let startup = 0; startup < 3; startup += 1) {
      pruneUpdateCache(storageRoot, "0.1.1-rc.4.13");
      const cache = updateCacheDirectory(storageRoot, fixture.version);
      for (const asset of assets) await cachedAsset(request, asset, cache, new AbortController().signal, () => undefined, () => undefined);
      assert.deepEqual(readdirSync(cache).sort(), assets.map((asset) => asset.name).sort());
    }
    assert.equal(transfers, 2);
    const obsolete = join(legacyRoot, "Ousia-update-5zg75O");
    const unrelated = join(legacyRoot, "Ousia-update-abcdef");
    mkdirSync(obsolete, { recursive: true });
    mkdirSync(unrelated, { recursive: true });
    writeFileSync(join(obsolete, msi.asset.name), "abc");
    writeFileSync(join(unrelated, "personal.txt"), "keep");
    removeLegacyDownloads(legacyRoot, "win32", "x64");
    assert.deepEqual(readdirSync(legacyRoot), ["Ousia-update-abcdef"]);
    pruneUpdateCache(storageRoot, fixture.version);
    assert.deepEqual(readdirSync(storageRoot), []);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-appimage"), () => {
  const directory = mkdtempSync(join(realpathSync(tmpdir()), "ousia-update-appimage-"));
  try {
    const fixture = signedUpdateFixture("linux");
    const appImage = join(directory, "current.AppImage");
    const path = join(directory, fixture.asset.name);
    writeFileSync(appImage, "old", { mode: 0o755 });
    writeFileSync(path, "abc");
    let failLaunch = true;
    let relaunches = 0;
    const installer = createUpdateInstaller({
      platform: "linux",
      arch: "x64",
      current: "0.1.1-rc.4.13",
      executable: appImage,
      appImage,
      root: join(directory, "staged"),
      publicKey: fixture.publicKey,
      acceptedLicence: () => fixtureLicence,
      relaunch: (file) => {
        assert.equal(file, appImage);
        relaunches += 1;
        if (failLaunch) throw new ApplicationFailure({ id: "error.updates.apply" });
      }
    });
    const reserved = installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: fixture.proof });
    const update = installer.restore(reserved);
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(appImage, "utf8"), "old");
    failLaunch = false;
    installer.launch(update);
    assert.equal(readFileSync(appImage, "utf8"), "abc");
    assert.equal(relaunches, 2);
    writeFileSync(appImage, "old");
    installer.launch(update, false);
    assert.equal(readFileSync(appImage, "utf8"), "abc");
    assert.equal(relaunches, 2);
    assert.ok(readdirSync(directory).some((entry) => entry.startsWith(RELEASE_SOURCE.reservationPrefix) && readFileSync(join(directory, entry, `current.AppImage${RELEASE_SOURCE.appImageRollbackSuffix}`), "utf8") === "old"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-pkg"), () => {
  const directory = mkdtempSync(join(realpathSync(tmpdir()), "ousia-update-pkg-"));
  try {
    const fixture = signedUpdateFixture("darwin");
    const current = "0.1.1-rc.4.13";
    const bundle = join(directory, "Renamed Ousia.app");
    const executable = join(bundle, "Contents", "MacOS", "Ousia");
    const path = join(directory, fixture.asset.name);
    const calls = [];
    let rejectSignature = false;
    let rejectExpansion = false;
    let rejectRelaunch = false;
    let packageVersion = fixture.version;
    let accepted = fixtureLicence;
    let expansions = 0;

    function createBundle(destination, version, bytes) {
      mkdirSync(join(destination, "Contents", "MacOS"), { recursive: true });
      writeFileSync(join(destination, "Contents", "Info.plist"), JSON.stringify({ CFBundleIdentifier: "io.ousia.desktop", CFBundleExecutable: "Ousia", CFBundleShortVersionString: version }));
      writeFileSync(join(destination, "Contents", "MacOS", "Ousia"), bytes, { mode: 0o755 });
    }

    createBundle(bundle, current, "old");
    writeFileSync(path, "abc");
    const installer = createUpdateInstaller({
      platform: "darwin",
      arch: "x64",
      current,
      executable,
      appImage: undefined,
      root: join(directory, "staged"),
      publicKey: fixture.publicKey,
      acceptedLicence: () => accepted,
      runTool: (tool, args) => {
        if (tool === "/usr/bin/plutil") return readFileSync(args[4], "utf8");
        if (tool === "/usr/sbin/pkgutil") {
          expansions += 1;
          assert.equal(args[0], "--expand-full");
          assert.equal(readFileSync(args[1], "utf8"), "abc");
          if (rejectExpansion) throw new ApplicationFailure({ id: "error.updates.apply" });
          createBundle(join(args[2], "io.ousia.desktop.pkg", "Payload", "Ousia.app"), packageVersion, "new");
        } else if (tool === "/usr/bin/ditto") cpSync(args[0], args[1], { recursive: true });
        else {
          assert.equal(tool, "/usr/bin/codesign");
          assert.deepEqual(args.slice(0, 3), ["--verify", "--deep", "--strict"]);
          if (rejectSignature) throw new ApplicationFailure({ id: "error.updates.apply" });
        }
        return "";
      },
      relaunch: (file) => {
        calls.push(file);
        if (rejectRelaunch) throw new ApplicationFailure({ id: "error.updates.apply" });
      }
    });
    assert.equal(installer.canInstall(fixture.asset), true);
    assert.throws(() => installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: null }));
    const reservation = installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: fixture.proof });
    const update = installer.restore(reservation);
    accepted = { ...fixtureLicence, revision: "different" };
    assert.throws(() => installer.launch(update), (error) => error instanceof ApplicationFailure && error.error.id === "error.updates.licence");
    assert.equal(expansions, 0);
    assert.equal(readFileSync(executable, "utf8"), "old");
    accepted = fixtureLicence;

    rejectExpansion = true;
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(executable, "utf8"), "old");
    rejectExpansion = false;
    packageVersion = current;
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(executable, "utf8"), "old");
    packageVersion = fixture.version;
    rejectSignature = true;
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(executable, "utf8"), "old");
    rejectSignature = false;
    rejectRelaunch = true;
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(executable, "utf8"), "old");
    rejectRelaunch = false;
    installer.launch(update, false);
    assert.equal(readFileSync(executable, "utf8"), "new");
    assert.deepEqual(calls, [executable]);
    assert.ok(readdirSync(directory).some((entry) => entry.startsWith(RELEASE_SOURCE.reservationPrefix) && readFileSync(join(directory, entry, "Renamed Ousia.app.previous", "Contents", "MacOS", "Ousia"), "utf8") === "old"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-msi"), () => {
  const directory = mkdtempSync(join(realpathSync(tmpdir()), "ousia-update-msi-"));
  try {
    const fixture = signedUpdateFixture("win32", "msi");
    const path = join(directory, fixture.asset.name);
    writeFileSync(path, "abc");
    const registration = { productCode: "{A1234567-BCDE-F012-3456-789ABCDEF012}", upgradeCode: "{B1234567-BCDE-F012-3456-789ABCDEF012}", context: 2 };
    let registered = registration;
    const executable = "C:\\Program Files\\Ousia\\Ousia.exe";
    const commands = [];

    function decodeCommand(file, args) {
      assert.equal(file, "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe");
      assert.deepEqual(args.slice(0, -1), ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-EncodedCommand"]);
      const source = Buffer.from(args.at(-1), "base64").toString("utf16le");
      const encoded = source.match(/\}\s+'([A-Za-z0-9+/=]+)'\s*$/u)?.[1];
      assert.ok(encoded);

      const data = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
      assert.equal(data.executable, executable);
      assert.equal(data.name, "Ousia");
      return { source, data };
    }

    const installer = createUpdateInstaller({
      platform: "win32",
      arch: "x64",
      current: "0.1.1-rc.4.13",
      executable,
      appImage: undefined,
      root: join(directory, "staged"),
      publicKey: fixture.publicKey,
      acceptedLicence: () => fixtureLicence,
      systemRoot: "C:\\Windows",
      appRoot: requirePath("."),
      language: () => "en",
      runTool: (file, args) => {
        const { source, data } = decodeCommand(file, args);
        const { diagnostics, ...query } = data;
        assert.deepEqual(query, { name: "Ousia", executable });
        assert.ok(diagnostics);
        assert.match(source, /\bConvertTo-Json\b/iu);
        assert.doesNotMatch(source, /\bStart-Process\b/iu);
        assert.match(source, /\bProductsEx\b/iu);
        assert.match(source, /\bComponentPath\b/iu);
        return JSON.stringify(registered);
      },
      relaunch: (file, args) => {
        const { source, data } = decodeCommand(file, args);
        assert.equal(data.msiexec, "C:\\Windows\\System32\\msiexec.exe");
        assert.equal(data.digest, fixture.asset.digest);
        assert.equal(readFileSync(data.path, "utf8"), "abc");
        assert.equal(data.productCode, registration.productCode);
        assert.equal(data.upgradeCode, registration.upgradeCode);
        assert.equal(data.context, registration.context);
        assert.match(source, /\bStart-Process\b/iu);
        assert.match(source, /\/quiet\s+\/norestart/iu);
        assert.match(source, /\bAPPLICATIONFOLDER=/iu);
        assert.match(source, /\bREINSTALLMODE=vamus\b/iu);
        assert.match(source, /\bWait\s*=\s*\$true\b/iu);
        assert.match(source, /\bGet-FileHash\s+-InputStream\b/iu);
        commands.push(data);
      }
    });
    assert.equal(installer.canInstall(fixture.asset), true);
    assert.equal(installer.canInstall(signedUpdateFixture().asset), false);
    assert.throws(() => installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: null }));
    const reservation = installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: fixture.proof });
    const update = installer.restore(reservation);
    registered = { ...registration, upgradeCode: "{C1234567-BCDE-F012-3456-789ABCDEF012}" };
    assert.throws(() => installer.launch(update));
    assert.deepEqual(commands, []);
    registered = registration;
    installer.launch(update, false);
    installer.launch(update);
    assert.deepEqual(commands.map((entry) => entry.restart), [false, true]);
    assert.deepEqual(commands.map((entry) => entry.context), [2, 2]);
    writeFileSync(update.path, "tampered");
    assert.throws(() => installer.launch(update));
    assert.equal(commands.length, 2);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
