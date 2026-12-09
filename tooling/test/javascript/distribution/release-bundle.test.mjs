/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { generateKeyPairSync, verify } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { test } from "node:test";
import { verifySbom } from "../../../build/src/distribution/sbom/contract.mjs";
import { BUILD_PATHS } from "../../../build/config/paths.mjs";
import { releaseTargets } from "../../../build/src/distribution/distribution.mjs";
import { referenceFingerprint } from "../fixtures/fingerprint.fixture.mjs";
import { collectReleaseTarget, releaseAssetNames, signReleaseBundle, verifyReleaseBundle } from "../../../build/src/distribution/release-bundle.mjs";
import { publishRelease, validateReleaseTrigger } from "../../../build/src/distribution/release-publication.mjs";
import { updateSigner, workflowUpdateSigner } from "../../../build/src/distribution/update-signature.mjs";
import { RELEASE_SOURCE } from "../../../repository/config/manifest.mjs";
import { MANIFEST_PATH } from "../../../repository/config/paths.mjs";
import { readJson } from "../../../repository/src/metadata/manifest.mjs";
import messages from "../../../messages/src/catalog.cjs";

const { version } = readJson(MANIFEST_PATH);
const licenceContract = readJson("src/config/app/data/licensing.json");
const licence = { revision: licenceContract.revision, digests: Object.fromEntries(Object.entries(licenceContract.documents).map(([language, file]) => [language, referenceFingerprint(`${licenceContract.directory}/${file}`).sha256])) };
const reportName = basename(BUILD_PATHS.distributionReport);

test(messages.logText("test.distribution.release-bundle"), async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-release-"));
  try {
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const key = join(directory, RELEASE_SOURCE.signingKeyFilename);
    writeFileSync(key, privateKey.export({ format: "pem", type: "pkcs8" }));
    const signer = updateSigner(key, publicKey.export({ format: "pem", type: "spki" }).toString());
    const input = join(directory, "input");
    const output = join(directory, "output");
    mkdirSync(input);
    const targets = releaseTargets();
    assert.equal(targets.length, 5);
    const expected = new Map();
    for (const target of targets) {
      const path = join(input, `release-input-${target.platform}-${target.arch}`);
      mkdirSync(path);
      const files = [];
      for (const installer of target.installers) {
        const name = basename(installer);
        const artifact = join(path, name);
        writeFileSync(artifact, name);
        const { size, sha256 } = referenceFingerprint(artifact);
        expected.set(name, { version, name, size, sha256, licence });
        files.push({ file: target.platform === "win32" ? installer.replaceAll("/", "\\") : installer.replaceAll("\\", "/"), size, sha256 });
      }
      const sbom = join(path, basename(target.sbom));
      writeFileSync(sbom, JSON.stringify({
        bomFormat: "CycloneDX",
        specVersion: "1.6",
        version: 1,
        metadata: {
          component: { type: "application", name: "Ousia", version },
          properties: [
            { name: "ousia:platform", value: target.platform },
            { name: "ousia:architecture", value: target.arch }
          ]
        },
        components: files.map(({ file, size, sha256 }) => {
          const name = file.replaceAll("\\", "/").split("/").at(-1);
          return {
            type: "file",
            "bom-ref": `installer:${name}`,
            name,
            hashes: [
              { alg: "SHA-256", content: sha256 }
            ],
            properties: [
              { name: "ousia:distribution-evidence", value: "installer" },
              { name: "ousia:bytes", value: String(size) }
            ]
          };
        })
      }));
      const { size, sha256 } = referenceFingerprint(sbom);
      expected.set(basename(sbom), { version, name: basename(sbom), size, sha256, licence });
      files.push({ file: target.sbom, size, sha256 });
      writeFileSync(join(path, reportName), JSON.stringify({ version, platform: target.platform, arch: target.arch, licence, files }));
    }
    assert.equal(expected.size, 11);
    const [target] = targets;
    const path = join(input, `release-input-${target.platform}-${target.arch}`);
    const artifact = join(path, basename(target.installers[0]));
    const original = readFileSync(artifact);
    const sbomPath = join(path, basename(target.sbom));
    const originalSbom = readFileSync(sbomPath);
    const installers = target.installers.map((file) => referenceFingerprint(join(path, basename(file))));
    const bom = JSON.parse(originalSbom.toString("utf8"));
    verifySbom(bom, version, target, installers);
    const wrongVersion = structuredClone(bom);
    wrongVersion.metadata.component.version = "0.0.0";
    const wrongDigest = structuredClone(bom);
    wrongDigest.components[0].hashes[0].content = "0".repeat(64);
    const repeated = structuredClone(bom);
    repeated.components.push(repeated.components[0]);
    const wrongSchema = structuredClone(bom);
    wrongSchema.specVersion = "unknown";
    for (const changed of [wrongVersion, wrongDigest, repeated, wrongSchema]) assert.throws(() => verifySbom(changed, version, target, installers));

    writeFileSync(sbomPath, JSON.stringify({
      ...bom,
      components: []
    }));
    const reportPath = join(path, reportName);
    const originalReport = readFileSync(reportPath);
    const alteredReport = JSON.parse(originalReport.toString("utf8"));
    Object.assign(alteredReport.files.at(-1), { size: referenceFingerprint(sbomPath).size, sha256: referenceFingerprint(sbomPath).sha256 });
    writeFileSync(reportPath, JSON.stringify(alteredReport));
    await assert.rejects(() => signReleaseBundle(input, output, signer));
    assert.equal(existsSync(output), false);
    writeFileSync(sbomPath, originalSbom);
    writeFileSync(reportPath, originalReport);

    rmSync(artifact);
    await assert.rejects(() => signReleaseBundle(input, output, signer));
    assert.equal(existsSync(output), false);
    writeFileSync(artifact, "changed");
    await assert.rejects(() => signReleaseBundle(input, output, signer));
    assert.equal(existsSync(output), false);
    writeFileSync(artifact, original);
    const signatures = await signReleaseBundle(input, output, signer);
    assert.equal(signatures.length, 22);
    assert.equal(readdirSync(output).length, 22);
    for (const [name, record] of expected) {
      const { payload, signature } = readJson(join(output, `${name}${RELEASE_SOURCE.signatureSuffix}`));
      assert.deepEqual(JSON.parse(payload), record);
      assert.equal(verify(null, Buffer.from(payload), publicKey, Buffer.from(signature, "base64")), true);
      const { size, sha256 } = referenceFingerprint(join(output, name));
      assert.deepEqual({ size, sha256 }, { size: record.size, sha256: record.sha256 });
    }
    const trust = publicKey.export({ format: "pem", type: "spki" }).toString();
    await verifyReleaseBundle(output, trust);
    await assert.rejects(() => verifyReleaseBundle(output));
    const name = [...expected.keys()][0];
    const published = join(output, name);
    const contents = readFileSync(published);
    writeFileSync(published, "modified");
    await assert.rejects(() => verifyReleaseBundle(output, trust));
    writeFileSync(published, contents);
    const manifest = `${published}${RELEASE_SOURCE.signatureSuffix}`;
    const document = readFileSync(manifest);
    rmSync(manifest);
    await assert.rejects(() => verifyReleaseBundle(output, trust));
    writeFileSync(manifest, document);
    writeFileSync(join(output, "unexpected"), "unexpected");
    await assert.rejects(() => verifyReleaseBundle(output, trust));
    rmSync(join(output, "unexpected"));
    await verifyReleaseBundle(output, trust);
    const collection = join(directory, "collection");
    const report = join(directory, reportName);
    const nativeTarget = { ...target, installers: target.installers.map((installer) => join(path, basename(installer))) };
    nativeTarget.sbom = join(path, basename(target.sbom));
    const files = [...nativeTarget.installers, nativeTarget.sbom].map(referenceFingerprint);
    writeFileSync(report, JSON.stringify({ version, platform: target.platform, arch: target.arch, licence, files }));
    await collectReleaseTarget(collection, nativeTarget, report);
    assert.deepEqual(readdirSync(collection).sort(), [reportName, ...[...nativeTarget.installers, nativeTarget.sbom].map((file) => basename(file))].sort());
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.distribution.publication"), async () => {
  const revision = "a".repeat(40);
  const tag = `v${version}`;
  const files = ["installer", "installer.update.json"];
  const environment = { GITHUB_REPOSITORY: `${RELEASE_SOURCE.owner}/${RELEASE_SOURCE.repo}`, GITHUB_SHA: revision, PUBLISH_RELEASE: "true" };
  const calls = [];
  let releases = "";
  let assets = "";
  let tags = "";
  let notes = "";
  let resolved = revision;
  const execute = /** @type {typeof import("../../../repository/src/execution/process.mjs").run} */ (/** @type {unknown} */ ((command, args) => {
    calls.push([command, ...args]);
    if (args[0] === "api") return { stdout: args.some((arg) => arg.includes("/assets?")) ? assets : releases };
    if (args[0] === "release" && args[1] === "upload") return { stdout: "" };
    if (args[0] === "ls-remote") return { stdout: tags };
    if (args[0] === "rev-parse") return { stdout: resolved };
    if (args[0] === "merge-base") return { stdout: "" };
    notes = readFileSync(args[args.indexOf("--notes-file") + 1], "utf8");
    return { stdout: "" };
  }));
  await publishRelease(files, environment, execute);
  const command = calls.at(-1);
  assert.deepEqual(command.slice(0, 5), ["gh", "release", "create", tag, files[0]]);
  assert.ok(command.includes(files[1]));
  assert.ok(command.includes(revision));
  assert.equal(command.includes("--prerelease"), version.includes("-rc."));
  const document = readFileSync(`docs/releases/${tag}.md`, "utf8");
  const [heading, ...body] = document.split("\n");
  assert.equal(command[command.indexOf("--title") + 1], heading.slice(2).trimEnd());
  assert.equal(notes, body.join("\n"));
  assert.equal(existsSync(command[command.indexOf("--notes-file") + 1]), false);
  assert.equal(command.includes("--draft"), false);

  tags = `${revision}\trefs/tags/${tag}\n`;
  await publishRelease(files, { ...environment, PUBLISH_RELEASE: "false" }, execute);
  assert.ok(calls.at(-1).includes("--verify-tag"));
  assert.ok(calls.at(-1).includes("--draft"));
  tags = `${"b".repeat(40)}\trefs/tags/${tag}\n`;
  await assert.rejects(() => publishRelease(files, environment, execute));
  releases = JSON.stringify({ id: 1, tag_name: tag });
  await assert.rejects(() => publishRelease(files, environment, execute));
  tags = "";
  await assert.rejects(() => publishRelease(files, environment, execute));
  await assert.rejects(() => publishRelease(files, { ...environment, GITHUB_SHA: "invalid" }, execute));

  tags = `${revision}\trefs/tags/${tag}\n`;
  await publishRelease(files, environment, execute);
  assert.deepEqual(calls.at(-1), ["gh", "release", "upload", tag, ...files, "--repo", environment.GITHUB_REPOSITORY]);
  await publishRelease(files, { ...environment, PUBLISH_RELEASE: "false" }, execute);
  assert.deepEqual(calls.at(-1), ["gh", "release", "upload", tag, ...files, "--repo", environment.GITHUB_REPOSITORY]);

  const published = { ...environment, GITHUB_EVENT_NAME: "release", GITHUB_REF: `refs/tags/${tag}`, RELEASE_ID: "1", RELEASE_DEFAULT_BRANCH: "main" };
  assert.equal(validateReleaseTrigger(published, execute), true);
  assert.ok(calls.some((call) => JSON.stringify(call) === JSON.stringify(["git", "merge-base", "--is-ancestor", revision, "refs/remotes/origin/main"])));
  const complete = releaseAssetNames().map((name) => ({ name, state: "uploaded", size: 1, digest: `sha256:${"a".repeat(64)}` }));
  assert.equal(complete.length, 22);
  assets = complete.map((record) => JSON.stringify(record)).join("\n");
  assert.equal(validateReleaseTrigger(published, execute), false);
  assert.equal(validateReleaseTrigger(environment, execute), true);
  assets = complete.slice(1).map((record) => JSON.stringify(record)).join("\n");
  assert.equal(validateReleaseTrigger(published, execute), true);
  assets = "";
  assert.throws(() => validateReleaseTrigger({ ...published, RELEASE_ID: "2" }, execute));
  assert.throws(() => validateReleaseTrigger({ ...published, GITHUB_REF: "refs/tags/v0.0.0" }, execute));
  assert.throws(() => validateReleaseTrigger({ ...published, RELEASE_ID: "" }, execute));
  assert.throws(() => validateReleaseTrigger({ ...published, RELEASE_DEFAULT_BRANCH: "" }, execute));
  resolved = "b".repeat(40);
  assert.throws(() => validateReleaseTrigger(published, execute));
  resolved = revision;
  assert.throws(() => validateReleaseTrigger(published, /** @type {typeof execute} */ (() => {
    throw new Error();
  })));
  await publishRelease(files, published, execute);
  assert.deepEqual(calls.at(-1), ["gh", "release", "upload", tag, ...files, "--repo", environment.GITHUB_REPOSITORY]);
  for (const invalid of [
    { ...published, GITHUB_REF: "refs/tags/v0.0.0" },
    { ...published, RELEASE_ID: "2" },
    { ...published, RELEASE_ID: "" }
  ]) {
    const before = calls.length;
    await assert.rejects(() => publishRelease(files, invalid, execute));
    assert.equal(calls.slice(before).some((call) => call[1] === "release"), false);
  }
  releases = "";
  await assert.rejects(() => publishRelease(files, published, execute));
  releases = JSON.stringify({ id: 1, tag_name: tag });

  const directory = mkdtempSync(join(tmpdir(), "ousia-publication-"));
  try {
    const local = files.map((name) => join(directory, name));
    for (const file of local) writeFileSync(file, basename(file));
    const records = local.map((file) => {
      const { size, sha256 } = referenceFingerprint(file);
      return { name: basename(file), state: "uploaded", size, digest: `sha256:${sha256}` };
    });
    tags = `${"b".repeat(40)}\trefs/tags/${tag}\n${revision}\trefs/tags/${tag}^{}\n`;
    assets = JSON.stringify(records[0]);
    await publishRelease(local, environment, execute);
    assert.deepEqual(calls.at(-1), ["gh", "release", "upload", tag, local[1], "--repo", environment.GITHUB_REPOSITORY]);

    assets = records.map((record) => JSON.stringify(record)).join("\n");
    const before = calls.length;
    await publishRelease(local, environment, execute);
    assert.equal(calls.slice(before).some((call) => call[1] === "release"), false);

    for (const invalid of [
      { ...records[0], digest: null },
      { ...records[0], digest: `sha256:${"b".repeat(64)}` },
      { ...records[0], size: records[0].size + 1 },
      { ...records[0], state: "starter" }
    ]) {
      assets = JSON.stringify(invalid);
      const before = calls.length;
      await assert.rejects(() => publishRelease(local, environment, execute));
      assert.equal(calls.slice(before).some((call) => call[1] === "release"), false);
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.distribution.workflow-signing"), () => {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const environment = { OUSIA_UPDATE_SIGNING_KEY: privateKey.export({ format: "pem", type: "pkcs8" }).toString() };
  const trust = publicKey.export({ format: "pem", type: "spki" }).toString();
  const signer = workflowUpdateSigner(environment, trust);
  assert.equal(Object.hasOwn(environment, "OUSIA_UPDATE_SIGNING_KEY"), false);
  const { payload, signature } = JSON.parse(signer(version, "installer", { size: 1, sha256: "a".repeat(64) }));
  assert.equal(verify(null, Buffer.from(payload), publicKey, Buffer.from(signature, "base64")), true);
  assert.throws(() => workflowUpdateSigner(environment, trust));
});
