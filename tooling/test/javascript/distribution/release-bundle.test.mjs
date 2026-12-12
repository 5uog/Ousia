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
import { nativeSigningPolicy } from "../../../build/src/distribution/authentication/policy.mjs";
import { verifyNativeAuthentication } from "../../../build/src/distribution/authentication/verify.mjs";
import { artifactFingerprint } from "../../../build/src/distribution/artifact-fingerprint.mjs";
import { verifySbom } from "../../../build/src/distribution/sbom/contract.mjs";
import { BUILD_PATHS } from "../../../build/config/paths.mjs";
import { RELEASE_NOTES_PATH } from "../../../build/config/packaging.mjs";
import { releaseTargets } from "../../../build/src/distribution/distribution.mjs";
import { referenceFingerprint } from "../fixtures/fingerprint.fixture.mjs";
import { referenceLicence, referenceSbom } from "../fixtures/release.fixture.mjs";
import { releaseComparisonFixture, releaseFixture } from "../fixtures/config/release.fixture.mjs";
import { nativeSigningFixture } from "../fixtures/config/native-signing.fixture.mjs";
import { collectReleaseTarget, releaseAssetNames, signReleaseBundle, verifyReleaseBundle } from "../../../build/src/distribution/release-bundle.mjs";
import { publicationNotes } from "../../../build/src/distribution/release-notes.mjs";
import { publishRelease, validateReleaseTrigger } from "../../../build/src/distribution/release-publication.mjs";
import { updateSigner, workflowUpdateSigner } from "../../../build/src/distribution/update-signature.mjs";
import { RELEASE_SOURCE } from "../../../repository/config/manifest.mjs";
import { MANIFEST_PATH } from "../../../repository/config/paths.mjs";
import { readJson } from "../../../repository/src/metadata/manifest.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { releaseBundleCases as testData } from "../fixtures/distribution/release-bundle.fixture.mjs";

const { version } = readJson(MANIFEST_PATH);
const licence = referenceLicence();
const reportName = basename(BUILD_PATHS.distributionReport);
const dockerBuild = readJson(releaseFixture.dockerBuildContract);

test(messages.logText("test.distribution.release-bundle"), async () => {
  const samples = testData.distributionReleaseBundle;
  const directory = mkdtempSync(join(tmpdir(), releaseFixture.scope.bundle));
  try {
    const { privateKey, publicKey } = generateKeyPairSync(releaseFixture.keyAlgorithm);
    const key = join(directory, RELEASE_SOURCE.signingKeyFilename);
    writeFileSync(key, privateKey.export(releaseFixture.privateKeyFormat));
    const signer = updateSigner(key, publicKey.export(releaseFixture.publicKeyFormat).toString());
    const input = join(directory, releaseFixture.input);
    const output = join(directory, releaseFixture.output);
    mkdirSync(input);
    const targets = releaseTargets();
    assert.equal(targets.length, releaseFixture.targetCount);
    const expected = new Map();
    const authentication = { win32: nativeSigningFixture.unsigned, darwin: nativeSigningFixture.unsigned, linux: nativeSigningFixture.linux };
    for (const target of targets) {
      const path = join(input, `${releaseFixture.inputPrefix}${target.platform}-${target.arch}`);
      mkdirSync(path);
      const files = [];
      for (const installer of target.installers) {
        const name = basename(installer);
        const artifact = join(path, name);
        writeFileSync(artifact, name);
        const { size, sha256 } = referenceFingerprint(artifact);
        expected.set(name, { version, name, size, sha256, licence });
        files.push({ file: target.platform === "win32" ? installer.replaceAll(samples.replaceAll, samples.replaceAllSecond) : installer.replaceAll(samples.replaceAll2, samples.replaceAllSecondSample), size, sha256 });
      }
      const sbom = join(path, basename(target.sbom));
      writeFileSync(sbom, JSON.stringify(referenceSbom(version, target, files)));
      const { size, sha256 } = referenceFingerprint(sbom);
      expected.set(basename(sbom), { version, name: basename(sbom), size, sha256, licence });
      files.push({ file: target.sbom, size, sha256 });
      writeFileSync(join(path, reportName), JSON.stringify({ version, platform: target.platform, arch: target.arch, licence, nativeAuthentication: authentication[target.platform], files }));
    }
    assert.equal(expected.size, releaseFixture.unsignedAssetCount);
    const [target] = targets;
    const path = join(input, `${releaseFixture.inputPrefix}${target.platform}-${target.arch}`);
    const artifact = join(path, basename(target.installers[0]));
    const original = readFileSync(artifact);
    const sbomPath = join(path, basename(target.sbom));
    const originalSbom = readFileSync(sbomPath);
    const installers = target.installers.map((file) => referenceFingerprint(join(path, basename(file))));
    const bom = JSON.parse(originalSbom.toString("utf8"));
    verifySbom(bom, version, target, installers);
    const wrongVersion = structuredClone(bom);
    wrongVersion.metadata.component.version = releaseFixture.wrongVersion;
    const wrongDigest = structuredClone(bom);
    wrongDigest.components[0].hashes[0].content = releaseFixture.wrongDigest;
    const repeated = structuredClone(bom);
    repeated.components.push(repeated.components[0]);
    const wrongSchema = structuredClone(bom);
    wrongSchema.specVersion = releaseFixture.wrongSchema;
    for (const changed of [wrongVersion, wrongDigest, repeated, wrongSchema]) assert.throws(() => verifySbom(changed, version, target, installers));

    writeFileSync(sbomPath, JSON.stringify({ ...bom, components: samples.components() }));
    const reportPath = join(path, reportName);
    const originalReport = readFileSync(reportPath);
    const originalRecord = JSON.parse(originalReport.toString("utf8"));
    for (const nativeAuthentication of [
      samples.testSecond,
      nativeSigningFixture.linux,
      { ...nativeSigningFixture.windows, thumbprint: samples.thumbprint }
    ]) {
      writeFileSync(reportPath, JSON.stringify({ ...originalRecord, nativeAuthentication }));
      await assert.rejects(() => signReleaseBundle(input, output, signer, samples.signReleaseBundleFourth()));
      assert.equal(existsSync(output), false);
    }

    const alteredReport = structuredClone(originalRecord);
    Object.assign(alteredReport.files.at(samples.at), { size: referenceFingerprint(sbomPath).size, sha256: referenceFingerprint(sbomPath).sha256 });
    writeFileSync(reportPath, JSON.stringify(alteredReport));
    await assert.rejects(() => signReleaseBundle(input, output, signer, samples.signReleaseBundleFourth()));
    assert.equal(existsSync(output), false);
    writeFileSync(sbomPath, originalSbom);
    writeFileSync(reportPath, originalReport);

    rmSync(artifact);
    await assert.rejects(() => signReleaseBundle(input, output, signer, samples.signReleaseBundleFourth()));
    assert.equal(existsSync(output), false);
    writeFileSync(artifact, releaseFixture.changedContent);
    await assert.rejects(() => signReleaseBundle(input, output, signer, samples.signReleaseBundleFourth()));
    assert.equal(existsSync(output), false);
    writeFileSync(artifact, original);
    const signedEnvironment = { ...nativeSigningFixture.windowsPolicyEnvironment, ...nativeSigningFixture.macPolicyEnvironment };
    await assert.rejects(() => signReleaseBundle(input, output, signer, signedEnvironment));
    assert.equal(existsSync(output), false);

    const trust = publicKey.export(releaseFixture.publicKeyFormat).toString();
    for (const { platforms, environment } of [
      { platforms: samples.platforms(), environment: nativeSigningFixture.windowsPolicyEnvironment },
      { platforms: samples.platforms2(), environment: nativeSigningFixture.macPolicyEnvironment },
      { platforms: samples.platforms3(), environment: signedEnvironment }
    ]) {
      const signedReports = [];
      for (const target of targets.filter(({ platform }) => platforms.includes(platform))) {
        const path = join(input, `${releaseFixture.inputPrefix}${target.platform}-${target.arch}`, reportName);
        const original = readJson(path);
        signedReports.push({ path, original });
        const nativeAuthentication = target.platform === "win32" ? nativeSigningFixture.windows : nativeSigningFixture.mac;
        writeFileSync(path, JSON.stringify({ ...original, nativeAuthentication }));
      }
      await assert.rejects(() => signReleaseBundle(input, output, signer, samples.signReleaseBundleFourth()));
      if (platforms.includes(samples.includes)) await assert.rejects(() => signReleaseBundle(input, output, signer, { ...environment, OUSIA_WINDOWS_SIGNER_SHA1: nativeSigningFixture.wrongThumbprint }));
      if (platforms.includes(samples.includesDarwin)) await assert.rejects(() => signReleaseBundle(input, output, signer, { ...environment, OUSIA_MAC_APPLICATION_IDENTITY: nativeSigningFixture.mac.application.replace(samples.replace, samples.replaceSecond) }));
      assert.equal(existsSync(output), false);

      await signReleaseBundle(input, output, signer, environment);
      await verifyReleaseBundle(output, trust);
      rmSync(output, { recursive: true });
      for (const { path, original } of signedReports) writeFileSync(path, JSON.stringify(original));
    }

    const signatures = await signReleaseBundle(input, output, signer, samples.signReleaseBundleFourth());
    assert.equal(signatures.length, releaseFixture.signedAssetCount);
    assert.equal(readdirSync(output).length, releaseFixture.signedAssetCount);
    for (const [name, record] of expected) {
      const { payload, signature } = readJson(join(output, `${name}${RELEASE_SOURCE.signatureSuffix}`));
      assert.deepEqual(JSON.parse(payload), record);
      assert.equal(verify(samples.verify, Buffer.from(payload), publicKey, Buffer.from(signature, releaseFixture.signatureEncoding)), true);
      const { size, sha256 } = referenceFingerprint(join(output, name));
      assert.deepEqual({ size, sha256 }, { size: record.size, sha256: record.sha256 });
    }
    await verifyReleaseBundle(output, trust);
    await assert.rejects(() => verifyReleaseBundle(output));
    const name = [...expected.keys()][0];
    const published = join(output, name);
    const contents = readFileSync(published);
    writeFileSync(published, releaseFixture.modifiedContent);
    await assert.rejects(() => verifyReleaseBundle(output, trust));
    writeFileSync(published, contents);
    const manifest = `${published}${RELEASE_SOURCE.signatureSuffix}`;
    const document = readFileSync(manifest);
    rmSync(manifest);
    await assert.rejects(() => verifyReleaseBundle(output, trust));
    writeFileSync(manifest, document);
    writeFileSync(join(output, releaseFixture.extraFile), releaseFixture.extraFile);
    await assert.rejects(() => verifyReleaseBundle(output, trust));
    rmSync(join(output, releaseFixture.extraFile));
    await verifyReleaseBundle(output, trust);
    const collection = join(directory, releaseFixture.collection);
    const report = join(directory, reportName);
    for (const target of targets) {
      const nativePath = join(input, `${releaseFixture.inputPrefix}${target.platform}-${target.arch}`);
      const nativeTarget = { ...target, installers: target.installers.map((installer) => join(nativePath, basename(installer))), sbom: join(nativePath, basename(target.sbom)) };
      const files = [...nativeTarget.installers, nativeTarget.sbom].map(referenceFingerprint);
      const record = { version, platform: target.platform, arch: target.arch, licence, nativeAuthentication: authentication[target.platform], files };
      const environment = target.platform === "linux" ? dockerBuild.services[`${target.platform}-${target.arch}`].environment : samples.environment();

      if (target.platform === "linux") {
        const developmentPolicy = nativeSigningPolicy(target.platform, samples.nativeSigningPolicySecond());
        writeFileSync(report, JSON.stringify({ ...record, nativeAuthentication: verifyNativeAuthentication(nativeTarget, developmentPolicy) }));
        await assert.rejects(() => collectReleaseTarget(collection, nativeTarget, report, environment), { message: messages.errorText("tooling.build.native_signing_invalid", target.platform) });
        assert.equal(existsSync(collection), false);

        const releasePolicy = nativeSigningPolicy(target.platform, environment);
        record.nativeAuthentication = verifyNativeAuthentication(nativeTarget, releasePolicy);
        assert.deepEqual(record.nativeAuthentication, nativeSigningFixture.linux);
      }

      writeFileSync(report, JSON.stringify(record));
      if (target.platform !== "linux") await assert.rejects(() => collectReleaseTarget(collection, nativeTarget, report, signedEnvironment));

      await collectReleaseTarget(collection, nativeTarget, report, environment);
      assert.deepEqual(readdirSync(collection).sort(), [reportName, ...[...nativeTarget.installers, nativeTarget.sbom].map((file) => basename(file))].sort());
      rmSync(collection, { recursive: true });
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.distribution.publication-comparison"), () => {
  const samples = testData.distributionPublicationComparison;
  const { body, tags, cases, footer } = releaseComparisonFixture;

  for (const { version, firstVersion, prerelease, previous } of cases) {
    const tag = `v${version}`;
    const expected = previous ? `${body.trimEnd()}${footer}${previous}...${tag}\n` : body;
    assert.equal(publicationNotes(body, firstVersion, tag, prerelease, tags), expected);
    assert.equal(publicationNotes(body, firstVersion, tag, prerelease, [...tags].reverse()), expected);
  }

  assert.equal(publicationNotes(body, samples.publicationNotesSecond, samples.publicationNotesThird, samples.publicationNotesFourth, samples.publicationNotesFifth()), body);
});

test(messages.logText("test.distribution.publication"), async (t) => {
  const samples = testData.distributionPublication;
  const directory = mkdtempSync(join(tmpdir(), releaseFixture.scope.publication));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const revision = samples.repeat.repeat(samples.repeatValue40);
  const tag = `v${version}`;
  const repository = `${RELEASE_SOURCE.owner}/${RELEASE_SOURCE.repo}`;
  const environment = { GITHUB_REPOSITORY: repository, GITHUB_SHA: revision, GITHUB_EVENT_NAME: samples.gITHUBEVENTNAME, GITHUB_REF: samples.gITHUBREF, RELEASE_DEFAULT_BRANCH: samples.rELEASEDEFAULTBRANCH, PUBLISH_RELEASE: samples.pUBLISHRELEASE, OUSIA_RELEASE_POLICY_TOKEN: samples.oUSIARELEASEPOLICYTOKEN };
  const files = releaseAssetNames().map((name) => join(directory, name));
  assert.equal(files.length, releaseFixture.signedAssetCount);
  for (const file of files) writeFileSync(file, basename(file));

  const sourceDocument = readFileSync(RELEASE_NOTES_PATH, "utf8");
  const [heading, ...bodyLines] = sourceDocument.split(samples.split);
  const sourceBody = bodyLines.join(samples.join);
  const previousTag = releaseComparisonFixture.initialTags[0];
  const footer = `${releaseComparisonFixture.footer}${previousTag}...${tag}`;
  const expectedBody = `${sourceBody.trimEnd()}${footer}\n`;
  const mutations = [];
  const assets = new Map();
  /** @type {{ id: number, tag_name: string, target_commitish: string, name: string, body: string, prerelease: boolean, draft: boolean, immutable: boolean }} */
  let release;
  let remote;
  let annotated = false;
  let policy = true;
  let resolved = revision;
  let failUpload = false;
  let omitAsset = false;
  let omitAfterTag = false;
  let failTags = false;
  let malformedTags = false;
  let sequence = 0;
  const execute = /** @type {typeof import("../../../repository/src/execution/process.mjs").run} */ (/** @type {unknown} */ ((command, args, options) => {
    const response = (value) => ({ stdout: JSON.stringify(value) });
    const lines = (values) => ({ stdout: values.map((value) => JSON.stringify(value)).join(samples.join) });
    if (command === "git") return { stdout: resolved };
    assert.equal(command, samples.expectedCommand);

    if (args[0] === "release") {
      assert.equal(args[1], samples.expectedValue);
      assert.equal(args[2], tag);
      assert.equal(release.draft, true);
      assert.equal(args.includes(samples.includes), false);
      const file = args[3];
      const name = basename(file);
      assert.equal(assets.has(name), false);
      if (failUpload && assets.size === 1) throw new Error();
      const { size, sha256 } = referenceFingerprint(file);
      mutations.push(samples.push);
      assets.set(name, { id: ++sequence, name, state: samples.state, size, digest: `sha256:${sha256}` });
      return samples.returnedValue();
    }

    const path = args.find((value) => value.startsWith(`repos/${repository}/`)).slice(`repos/${repository}/`.length);
    const method = args.includes(samples.includesMethod) ? args[args.indexOf(samples.indexOf) + 1] : samples.method;
    const fields = Object.fromEntries(args.filter((value, index) => samples.includes2().includes(args[index - 1])).map((value) => {
      const index = value.indexOf(samples.indexOf2);
      return [value.slice(samples.slice, index), value.slice(index + 1)];
    }));
    if (path === "immutable-releases") {
      assert.equal(options.env.GH_TOKEN, environment.OUSIA_RELEASE_POLICY_TOKEN);
      return response({ enabled: policy });
    }
    if (path.startsWith(samples.startsWith)) {
      const object = annotated ? { type: samples.type, sha: samples.repeatC.repeat(samples.repeatValue40) } : { type: samples.typeCommit, sha: remote };
      return lines(remote ? [
        { ref: `refs/tags/${tag}`, object }
      ] : samples.lines());
    }
    if (path === `git/tags/${samples.repeatC.repeat(samples.repeatValue40)}`) return response({
      object: { type: samples.typeCommit, sha: remote }
    });
    if (path.startsWith(samples.startsWith2)) {
      assert.ok(args.includes(samples.includesPaginate));
      if (failTags) throw new Error();
      if (malformedTags) return lines(samples.lines2());

      return lines(releaseComparisonFixture.initialTags.map((name) => ({ name })));
    }
    if (path.startsWith(samples.startsWith3)) return lines(release ? [release] : samples.lines());
    if (path === "releases" && method === "POST") {
      assert.equal(fields.draft, samples.expectedDraft);
      assert.equal(fields.tag_name, tag);
      assert.equal(fields.target_commitish, revision);
      assert.equal(fields.name, heading.slice(samples.sliceValue2).trimEnd());
      assert.equal(fields.body, expectedBody);
      assert.equal(fields.prerelease, String(version.includes(samples.includesRc)));
      release = { id: samples.id, tag_name: fields.tag_name, target_commitish: fields.target_commitish, name: fields.name, body: fields.body, prerelease: fields.prerelease === "true", draft: samples.draft, immutable: samples.immutable };
      mutations.push(samples.pushCreate);
      return response(release);
    }
    if (path.startsWith(samples.startsWith4)) return lines(omitAsset || (omitAfterTag && remote) ? [...assets.values()].slice(samples.slice, samples.sliceSecond) : [...assets.values()]);
    if (path.startsWith(samples.startsWithSample) && method === "DELETE") {
      assert.equal(release.draft, true);
      const id = Number(path.split(samples.splitSample).at(samples.at));
      const asset = [...assets.values()].find((candidate) => candidate.id === id);
      assert.ok(asset);
      assets.delete(asset.name);
      mutations.push(samples.pushDelete);
      return samples.returnedValue();
    }
    if (path === "git/refs" && method === "POST") {
      assert.equal(remote, undefined);
      assert.equal(fields.ref, `refs/tags/${tag}`);
      assert.equal(fields.sha, revision);
      assert.equal(assets.size, releaseFixture.signedAssetCount);
      remote = fields.sha;
      mutations.push(samples.pushTag);
      return response({ ref: fields.ref });
    }
    if (path === "releases/1" && method === "PATCH") {
      assert.equal(release.draft, true);
      assert.equal(fields.body, expectedBody);
      if (fields.draft === undefined) {
        release = { ...release, body: fields.body };
        mutations.push(samples.pushNotes);
        return response(release);
      }

      assert.equal(fields.draft, samples.expectedDraftFalse);
      assert.equal(remote, revision);
      assert.equal(policy, true);
      assert.equal(assets.size, releaseFixture.signedAssetCount);
      release = { ...release, body: fields.body, draft: samples.draftDisabled, immutable: samples.immutableEnabled };
      mutations.push(samples.pushPublish);
      return response(release);
    }
    assert.equal(path, samples.expectedPath);
    assert.equal(method, samples.expectedMethod);
    return response(release);
  }));

  const automatic = { ...environment, GITHUB_EVENT_NAME: samples.gITHUBEVENTNAMEPush };
  assert.equal(validateReleaseTrigger(environment, execute), true);
  assert.equal(validateReleaseTrigger(automatic, execute), true);
  for (const invalid of [
    { ...environment, GITHUB_EVENT_NAME: samples.gITHUBEVENTNAMERelease },
    { ...automatic, GITHUB_REF: samples.gITHUBREFTest },
    { ...automatic, GITHUB_REPOSITORY: samples.gITHUBREPOSITORY },
    { ...environment, GITHUB_REF: `refs/tags/${tag}` },
    { ...environment, GITHUB_SHA: samples.gITHUBSHA }
  ]) {
    assert.throws(() => validateReleaseTrigger(invalid, execute));
    await assert.rejects(() => publishRelease(files, invalid, execute));
  }
  resolved = samples.repeatB.repeat(samples.repeatValue40);
  assert.throws(() => validateReleaseTrigger(environment, execute));
  resolved = revision;
  remote = samples.repeatB.repeat(samples.repeatValue40);
  assert.throws(() => validateReleaseTrigger(environment, execute));
  assert.throws(() => validateReleaseTrigger(automatic, execute));
  await assert.rejects(() => publishRelease(files, environment, execute));
  remote = revision;
  annotated = true;
  assert.equal(validateReleaseTrigger(environment, execute), true);
  remote = samples.repeatB.repeat(samples.repeatValue40);
  assert.throws(() => validateReleaseTrigger(environment, execute));
  annotated = false;
  remote = undefined;
  await assert.rejects(() => publishRelease(files, { ...environment, OUSIA_RELEASE_POLICY_TOKEN: samples.oUSIARELEASEPOLICYTOKENEmpty }, execute));
  policy = false;
  await assert.rejects(() => publishRelease(files, environment, execute));
  policy = true;
  await assert.rejects(() => publishRelease(files.slice(samples.sliceValue1), environment, execute));
  assert.deepEqual(mutations, samples.expectedMutations());
  failTags = true;
  await assert.rejects(() => publishRelease(files, environment, execute));
  assert.deepEqual(mutations, samples.expectedMutations());
  failTags = false;
  malformedTags = true;
  await assert.rejects(() => publishRelease(files, environment, execute));
  assert.deepEqual(mutations, samples.expectedMutations());
  malformedTags = false;

  failUpload = true;
  await assert.rejects(() => publishRelease(files, environment, execute));
  assert.equal(release.draft, true);
  assert.equal(assets.size, 1);
  assert.equal(remote, undefined);
  assert.deepEqual(mutations, samples.expectedMutations2());
  failUpload = false;
  release.body = sourceBody;
  await publishRelease(files, { ...environment, PUBLISH_RELEASE: samples.pUBLISHRELEASEFalse }, execute);
  assert.equal(release.draft, true);
  assert.equal(release.body, expectedBody);
  assert.equal(assets.size, releaseFixture.signedAssetCount);
  assert.equal(remote, undefined);
  assert.equal(validateReleaseTrigger(environment, execute), true);
  assert.equal(validateReleaseTrigger(automatic, execute), true);

  const name = basename(files[0]);
  const original = assets.get(name);
  for (const invalid of [
    { ...original, state: samples.stateStarter },
    { ...original, digest: samples.digest },
    { ...original, digest: `sha256:${samples.repeatB.repeat(samples.repeatValue64)}` },
    { ...original, size: original.size + 1 }
  ]) {
    assets.set(name, invalid);
    const before = mutations.length;
    await assert.rejects(() => publishRelease(files, environment, execute));
    assert.equal(mutations.length, before);
  }
  await publishRelease(files, { ...environment, PUBLISH_RELEASE: samples.pUBLISHRELEASEFalse, REPLACE_RELEASE_DRAFT: samples.rEPLACERELEASEDRAFT }, execute);
  assert.deepEqual(mutations.slice(samples.slice2), samples.expectedSlice());
  const corrected = assets.get(name);
  assert.equal(corrected.digest, original.digest);
  assert.equal(corrected.size, original.size);

  assets.set(releaseFixture.extraFile, { ...original, name: releaseFixture.extraFile });
  const before = mutations.length;
  await assert.rejects(() => publishRelease(files, { ...environment, REPLACE_RELEASE_DRAFT: samples.rEPLACERELEASEDRAFT }, execute));
  assert.equal(mutations.length, before);
  assets.delete(releaseFixture.extraFile);
  omitAsset = true;
  await assert.rejects(() => publishRelease(files, environment, execute));
  assert.equal(release.draft, true);
  omitAsset = false;
  omitAfterTag = true;
  await assert.rejects(() => publishRelease(files, environment, execute));
  assert.equal(release.draft, true);
  assert.equal(remote, revision);
  assert.equal(mutations.at(samples.at), samples.expectedAt);
  omitAfterTag = false;

  await publishRelease(files, automatic, execute);
  assert.deepEqual(mutations.slice(samples.slice2), samples.expectedSlice2());
  assert.equal(release.immutable, true);
  assert.equal(validateReleaseTrigger(environment, execute), false);
  const publishedMutations = mutations.length;
  assert.equal(validateReleaseTrigger(automatic, execute), false);

  failTags = true;
  const publishedBody = release.body;
  assert.equal(publishedBody, expectedBody);
  assert.equal(readFileSync(RELEASE_NOTES_PATH, "utf8"), sourceDocument);
  const comparison = `${RELEASE_SOURCE.webOrigin}/${repository}/compare/`;
  for (const body of [publishedBody.replace(samples.replace(), samples.replaceSecond), sourceBody.replace(samples.replace(), samples.replaceSecond)]) {
    release.body = body;
    assert.equal(validateReleaseTrigger(environment, execute), false);
    await publishRelease(files, environment, execute);
  }
  for (const body of [publishedBody + "\nUnexpected text", sourceBody.trimEnd() + footer.replace(comparison, samples.replaceSecondSample), sourceBody.trimEnd() + footer.replace(previousTag, tag), sourceBody.trimEnd() + footer.replace(previousTag, `${previousTag}\n`), sourceBody.trimEnd() + footer.replace(`...${tag}`, `...${previousTag}`), sourceBody.trimEnd() + footer + "\nUnexpected text"]) {
    release.body = body;
    assert.throws(() => validateReleaseTrigger(environment, execute));
    await assert.rejects(() => publishRelease(files, environment, execute));
  }
  release.body = publishedBody;
  failTags = false;

  resolved = samples.repeatB.repeat(samples.repeatValue40);
  const later = { ...automatic, GITHUB_SHA: resolved };
  assert.equal(validateReleaseTrigger(later, execute), false);
  await assert.rejects(() => publishRelease(files, later, execute));
  assert.throws(() => validateReleaseTrigger({ ...later, GITHUB_EVENT_NAME: samples.gITHUBEVENTNAME }, execute));
  remote = undefined;
  assert.throws(() => validateReleaseTrigger(later, execute));
  remote = revision;
  assets.delete(name);
  assert.throws(() => validateReleaseTrigger(later, execute));
  assets.set(name, corrected);
  release.immutable = false;
  assert.throws(() => validateReleaseTrigger(later, execute));
  release.immutable = true;
  resolved = revision;

  await publishRelease(files, environment, execute);
  assets.delete(name);
  assert.throws(() => validateReleaseTrigger(environment, execute));
  await assert.rejects(() => publishRelease(files, { ...environment, REPLACE_RELEASE_DRAFT: samples.rEPLACERELEASEDRAFT }, execute));
  assets.set(name, corrected);
  release.immutable = false;
  assert.throws(() => validateReleaseTrigger(environment, execute));
  await assert.rejects(() => publishRelease(files, environment, execute));
  assert.equal(mutations.length, publishedMutations);
});

test(messages.logText("test.distribution.workflow-signing"), () => {
  const samples = testData.distributionWorkflowSigning;
  const { privateKey, publicKey } = generateKeyPairSync(releaseFixture.keyAlgorithm);
  const environment = { OUSIA_UPDATE_SIGNING_KEY: privateKey.export(releaseFixture.privateKeyFormat).toString() };
  const trust = publicKey.export(releaseFixture.publicKeyFormat).toString();
  const signer = workflowUpdateSigner(environment, trust);
  assert.equal(Object.hasOwn(environment, samples.hasOwnSecond), false);
  const { payload, signature } = JSON.parse(signer(version, samples.signerSecond, { size: samples.size, sha256: samples.repeat.repeat(samples.repeatValue64) }));
  assert.equal(verify(samples.verify, Buffer.from(payload), publicKey, Buffer.from(signature, releaseFixture.signatureEncoding)), true);
  assert.throws(() => workflowUpdateSigner(environment, trust));
});

test(messages.logText("test.distribution.empty-resource-fingerprint"), async (t) => {
  const samples = testData.distributionEmptyResourceFingerprint;
  const directory = mkdtempSync(join(tmpdir(), releaseFixture.scope.bundle));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const file = join(directory, releaseFixture.emptyFile);
  writeFileSync(file, Buffer.alloc(samples.alloc));
  await assert.rejects(() => artifactFingerprint(file));
  assert.deepEqual(await artifactFingerprint(file, samples.artifactFingerprintSecond()), { file, size: samples.size, sha256: releaseFixture.emptyDigest });
  await assert.rejects(() => artifactFingerprint(directory, samples.artifactFingerprintSecond()));
});
