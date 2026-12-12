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
import { nativeSigningPolicy } from "../../tooling/automation/build/distribution/authentication/policy.mjs";
import { verifyNativeAuthentication } from "../../tooling/automation/build/distribution/authentication/verify.mjs";
import { artifactFingerprint } from "../../tooling/automation/build/distribution/artifact-fingerprint.mjs";
import { verifySbom } from "../../tooling/automation/build/distribution/sbom/contract.mjs";
import { BUILD_PATHS } from "../../tooling/automation/build/config/paths.mjs";
import { RELEASE_NOTES_PATH } from "../../tooling/automation/build/config/packaging.mjs";
import { releaseTargets } from "../../tooling/automation/build/distribution/distribution.mjs";
import { referenceFingerprint } from "./helpers/fingerprint.mjs";
import { referenceLicence, referenceSbom } from "./fixtures/release-reference.fixture.mjs";
import { releaseComparisonFixture, releaseFixture } from "./fixtures/release.fixture.mjs";
import { nativeSigningFixture } from "./fixtures/native-signing.fixture.mjs";
import { collectReleaseTarget, releaseAssetNames, signReleaseBundle, verifyReleaseBundle } from "../../tooling/automation/build/distribution/release-bundle.mjs";
import { publicationNotes } from "../../tooling/automation/build/distribution/release-notes.mjs";
import { publishRelease, validateReleaseTrigger } from "../../tooling/automation/build/distribution/release-publication.mjs";
import { updateSigner, workflowUpdateSigner } from "../../tooling/automation/build/distribution/update-signature.mjs";
import { RELEASE_SOURCE } from "../../tooling/shared/repository/config/manifest.mjs";
import { MANIFEST_PATH } from "../../tooling/shared/repository/config/paths.mjs";
import { readJson } from "../../tooling/shared/repository/metadata/manifest.mjs";
import messages from "../../tooling/shared/messages/catalog.cjs";
import { releaseBundleCases as testData } from "./fixtures/release-bundle.fixture.mjs";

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
        files.push({ file: target.platform === "win32" ? installer.replaceAll(samples.portablePathSeparator, samples.windowsPathSeparator) : installer.replaceAll(samples.foreignPathSeparator, samples.posixPathSeparator), size, sha256 });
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

    writeFileSync(sbomPath, JSON.stringify({ ...bom, components: samples.emptySbomComponents() }));
    const reportPath = join(path, reportName);
    const originalReport = readFileSync(reportPath);
    const originalRecord = JSON.parse(originalReport.toString("utf8"));
    for (const nativeAuthentication of [
      samples.missingAuthentication,
      nativeSigningFixture.linux,
      { ...nativeSigningFixture.windows, thumbprint: samples.invalidThumbprint }
    ]) {
      writeFileSync(reportPath, JSON.stringify({ ...originalRecord, nativeAuthentication }));
      await assert.rejects(() => signReleaseBundle(input, output, signer, samples.unsignedSigningEnvironment()));
      assert.equal(existsSync(output), false);
    }

    const alteredReport = structuredClone(originalRecord);
    Object.assign(alteredReport.files.at(samples.lastReportFileIndex), { size: referenceFingerprint(sbomPath).size, sha256: referenceFingerprint(sbomPath).sha256 });
    writeFileSync(reportPath, JSON.stringify(alteredReport));
    await assert.rejects(() => signReleaseBundle(input, output, signer, samples.unsignedSigningEnvironment()));
    assert.equal(existsSync(output), false);
    writeFileSync(sbomPath, originalSbom);
    writeFileSync(reportPath, originalReport);

    rmSync(artifact);
    await assert.rejects(() => signReleaseBundle(input, output, signer, samples.unsignedSigningEnvironment()));
    assert.equal(existsSync(output), false);
    writeFileSync(artifact, releaseFixture.changedContent);
    await assert.rejects(() => signReleaseBundle(input, output, signer, samples.unsignedSigningEnvironment()));
    assert.equal(existsSync(output), false);
    writeFileSync(artifact, original);
    const signedEnvironment = { ...nativeSigningFixture.windowsPolicyEnvironment, ...nativeSigningFixture.macPolicyEnvironment };
    await assert.rejects(() => signReleaseBundle(input, output, signer, signedEnvironment));
    assert.equal(existsSync(output), false);

    const trust = publicKey.export(releaseFixture.publicKeyFormat).toString();
    for (const { platforms, environment } of [
      { platforms: samples.windowsOnlyPlatforms(), environment: nativeSigningFixture.windowsPolicyEnvironment },
      { platforms: samples.macOnlyPlatforms(), environment: nativeSigningFixture.macPolicyEnvironment },
      { platforms: samples.signedDesktopPlatforms(), environment: signedEnvironment }
    ]) {
      const signedReports = [];
      for (const target of targets.filter(({ platform }) => platforms.includes(platform))) {
        const path = join(input, `${releaseFixture.inputPrefix}${target.platform}-${target.arch}`, reportName);
        const original = readJson(path);
        signedReports.push({ path, original });
        const nativeAuthentication = target.platform === "win32" ? nativeSigningFixture.windows : nativeSigningFixture.mac;
        writeFileSync(path, JSON.stringify({ ...original, nativeAuthentication }));
      }
      await assert.rejects(() => signReleaseBundle(input, output, signer, samples.unsignedSigningEnvironment()));
      if (platforms.includes(samples.windowsPlatform)) await assert.rejects(() => signReleaseBundle(input, output, signer, { ...environment, OUSIA_WINDOWS_SIGNER_SHA1: nativeSigningFixture.wrongThumbprint }));
      if (platforms.includes(samples.macPlatform)) await assert.rejects(() => signReleaseBundle(input, output, signer, { ...environment, OUSIA_MAC_APPLICATION_IDENTITY: nativeSigningFixture.mac.application.replace(samples.originalIdentityFragment, samples.mismatchedIdentityFragment) }));
      assert.equal(existsSync(output), false);

      await signReleaseBundle(input, output, signer, environment);
      await verifyReleaseBundle(output, trust);
      rmSync(output, { recursive: true });
      for (const { path, original } of signedReports) writeFileSync(path, JSON.stringify(original));
    }

    const signatures = await signReleaseBundle(input, output, signer, samples.unsignedSigningEnvironment());
    assert.equal(signatures.length, releaseFixture.signedAssetCount);
    assert.equal(readdirSync(output).length, releaseFixture.signedAssetCount);
    for (const [name, record] of expected) {
      const { payload, signature } = readJson(join(output, `${name}${RELEASE_SOURCE.signatureSuffix}`));
      assert.deepEqual(JSON.parse(payload), record);
      assert.equal(verify(samples.signatureAlgorithm, Buffer.from(payload), publicKey, Buffer.from(signature, releaseFixture.signatureEncoding)), true);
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
      const environment = target.platform === "linux" ? dockerBuild.services[`${target.platform}-${target.arch}`].environment : samples.developmentEnvironment();

      if (target.platform === "linux") {
        const developmentPolicy = nativeSigningPolicy(target.platform, samples.developmentPolicyEnvironment());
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

  assert.equal(publicationNotes(body, samples.stableVersion, samples.stableTag, samples.stablePrereleaseFlag, samples.prereleaseOnlyTags()), body);
});

test(messages.logText("test.distribution.publication"), async (t) => {
  const samples = testData.distributionPublication;
  const directory = mkdtempSync(join(tmpdir(), releaseFixture.scope.publication));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const revision = samples.revisionDigit.repeat(samples.revisionLength);
  const tag = `v${version}`;
  const repository = `${RELEASE_SOURCE.owner}/${RELEASE_SOURCE.repo}`;
  const environment = { GITHUB_REPOSITORY: repository, GITHUB_SHA: revision, GITHUB_EVENT_NAME: samples.manualWorkflowEvent, GITHUB_REF: samples.defaultBranchRef, RELEASE_DEFAULT_BRANCH: samples.defaultBranch, PUBLISH_RELEASE: samples.publishEnabled, OUSIA_RELEASE_POLICY_TOKEN: samples.policyToken };
  const files = releaseAssetNames().map((name) => join(directory, name));
  assert.equal(files.length, releaseFixture.signedAssetCount);
  for (const file of files) writeFileSync(file, basename(file));

  const sourceDocument = readFileSync(RELEASE_NOTES_PATH, "utf8");
  const [heading, ...bodyLines] = sourceDocument.split(samples.sourceLineSeparator);
  const sourceBody = bodyLines.join(samples.bodyLineSeparator);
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
  const execute = /** @type {typeof import("../../tooling/shared/repository/execution/process.mjs").run} */ (/** @type {unknown} */ ((command, args, options) => {
    const response = (value) => ({ stdout: JSON.stringify(value) });
    const lines = (values) => ({ stdout: values.map((value) => JSON.stringify(value)).join(samples.bodyLineSeparator) });
    if (command === "git") return { stdout: resolved };
    assert.equal(command, samples.githubCommand);

    if (args[0] === "release") {
      assert.equal(args[1], samples.uploadCommand);
      assert.equal(args[2], tag);
      assert.equal(release.draft, true);
      assert.equal(args.includes(samples.clobberArgument), false);
      const file = args[3];
      const name = basename(file);
      assert.equal(assets.has(name), false);
      if (failUpload && assets.size === 1) throw new Error();
      const { size, sha256 } = referenceFingerprint(file);
      mutations.push(samples.uploadMutation);
      assets.set(name, { id: ++sequence, name, state: samples.uploadedState, size, digest: `sha256:${sha256}` });
      return samples.emptyCommandResponse();
    }

    const path = args.find((value) => value.startsWith(`repos/${repository}/`)).slice(`repos/${repository}/`.length);
    const method = args.includes(samples.methodArgument) ? args[args.indexOf(samples.methodOption) + 1] : samples.defaultHttpMethod;
    const fields = Object.fromEntries(args.filter((_value, index) => samples.fieldArguments().includes(args[index - 1])).map((value) => {
      const index = value.indexOf(samples.fieldAssignmentSeparator);
      return [value.slice(samples.fieldNameStart, index), value.slice(index + 1)];
    }));
    if (path === "immutable-releases") {
      assert.equal(options.env.GH_TOKEN, environment.OUSIA_RELEASE_POLICY_TOKEN);
      return response({ enabled: policy });
    }
    if (path.startsWith(samples.matchingRefsEndpoint)) {
      const object = annotated ? { type: samples.tagObjectType, sha: samples.annotatedTagDigit.repeat(samples.revisionLength) } : { type: samples.commitObjectType, sha: remote };
      return lines(remote ? [
        { ref: `refs/tags/${tag}`, object }
      ] : samples.emptyApiResponse());
    }
    if (path === `git/tags/${samples.annotatedTagDigit.repeat(samples.revisionLength)}`) return response({
      object: { type: samples.commitObjectType, sha: remote }
    });
    if (path.startsWith(samples.tagsEndpoint)) {
      assert.ok(args.includes(samples.paginationArgument));
      if (failTags) throw new Error();
      if (malformedTags) return lines(samples.malformedTagsResponse());

      return lines(releaseComparisonFixture.initialTags.map((name) => ({ name })));
    }
    if (path.startsWith(samples.releasesEndpoint)) return lines(release ? [release] : samples.emptyApiResponse());
    if (path === "releases" && method === "POST") {
      assert.equal(fields.draft, samples.expectedDraftFlag);
      assert.equal(fields.tag_name, tag);
      assert.equal(fields.target_commitish, revision);
      assert.equal(fields.name, heading.slice(samples.commandArgumentsStart).trimEnd());
      assert.equal(fields.body, expectedBody);
      assert.equal(fields.prerelease, String(version.includes(samples.prereleaseMarker)));
      release = { id: samples.releaseId, tag_name: fields.tag_name, target_commitish: fields.target_commitish, name: fields.name, body: fields.body, prerelease: fields.prerelease === "true", draft: samples.initialDraft, immutable: samples.initialImmutable };
      mutations.push(samples.createMutation);
      return response(release);
    }
    if (path.startsWith(samples.releaseAssetsEndpoint)) return lines(omitAsset || (omitAfterTag && remote) ? [...assets.values()].slice(samples.fieldNameStart, samples.lastPathSegmentIndex) : [...assets.values()]);
    if (path.startsWith(samples.assetEndpointPrefix) && method === "DELETE") {
      assert.equal(release.draft, true);
      const id = Number(path.split(samples.pathSeparator).at(samples.lastMutationIndex));
      const asset = [...assets.values()].find((candidate) => candidate.id === id);
      assert.ok(asset);
      assets.delete(asset.name);
      mutations.push(samples.deleteMutation);
      return samples.emptyCommandResponse();
    }
    if (path === "git/refs" && method === "POST") {
      assert.equal(remote, undefined);
      assert.equal(fields.ref, `refs/tags/${tag}`);
      assert.equal(fields.sha, revision);
      assert.equal(assets.size, releaseFixture.signedAssetCount);
      remote = fields.sha;
      mutations.push(samples.tagMutation);
      return response({ ref: fields.ref });
    }
    if (path === "releases/1" && method === "PATCH") {
      assert.equal(release.draft, true);
      assert.equal(fields.body, expectedBody);
      if (fields.draft === undefined) {
        release = { ...release, body: fields.body };
        mutations.push(samples.notesMutation);
        return response(release);
      }

      assert.equal(fields.draft, samples.expectedPublishFlag);
      assert.equal(remote, revision);
      assert.equal(policy, true);
      assert.equal(assets.size, releaseFixture.signedAssetCount);
      release = { ...release, body: fields.body, draft: samples.publishedDraftState, immutable: samples.publishedImmutableState };
      mutations.push(samples.publishMutation);
      return response(release);
    }
    assert.equal(path, samples.releaseEndpoint);
    assert.equal(method, samples.releaseReadMethod);
    return response(release);
  }));

  const automatic = { ...environment, GITHUB_EVENT_NAME: samples.pushWorkflowEvent };
  assert.equal(validateReleaseTrigger(environment, execute), true);
  assert.equal(validateReleaseTrigger(automatic, execute), true);
  for (const invalid of [
    { ...environment, GITHUB_EVENT_NAME: samples.releaseWorkflowEvent },
    { ...automatic, GITHUB_REF: samples.featureBranchRef },
    { ...automatic, GITHUB_REPOSITORY: samples.foreignRepository },
    { ...environment, GITHUB_REF: `refs/tags/${tag}` },
    { ...environment, GITHUB_SHA: samples.invalidRevision }
  ]) {
    assert.throws(() => validateReleaseTrigger(invalid, execute));
    await assert.rejects(() => publishRelease(files, invalid, execute));
  }
  resolved = samples.mismatchedRevisionDigit.repeat(samples.revisionLength);
  assert.throws(() => validateReleaseTrigger(environment, execute));
  resolved = revision;
  remote = samples.mismatchedRevisionDigit.repeat(samples.revisionLength);
  assert.throws(() => validateReleaseTrigger(environment, execute));
  assert.throws(() => validateReleaseTrigger(automatic, execute));
  await assert.rejects(() => publishRelease(files, environment, execute));
  remote = revision;
  annotated = true;
  assert.equal(validateReleaseTrigger(environment, execute), true);
  remote = samples.mismatchedRevisionDigit.repeat(samples.revisionLength);
  assert.throws(() => validateReleaseTrigger(environment, execute));
  annotated = false;
  remote = undefined;
  await assert.rejects(() => publishRelease(files, { ...environment, OUSIA_RELEASE_POLICY_TOKEN: samples.missingPolicyToken }, execute));
  policy = false;
  await assert.rejects(() => publishRelease(files, environment, execute));
  policy = true;
  await assert.rejects(() => publishRelease(files.slice(samples.missingFirstAssetIndex), environment, execute));
  assert.deepEqual(mutations, samples.noMutations());
  failTags = true;
  await assert.rejects(() => publishRelease(files, environment, execute));
  assert.deepEqual(mutations, samples.noMutations());
  failTags = false;
  malformedTags = true;
  await assert.rejects(() => publishRelease(files, environment, execute));
  assert.deepEqual(mutations, samples.noMutations());
  malformedTags = false;

  failUpload = true;
  await assert.rejects(() => publishRelease(files, environment, execute));
  assert.equal(release.draft, true);
  assert.equal(assets.size, 1);
  assert.equal(remote, undefined);
  assert.deepEqual(mutations, samples.failedUploadMutations());
  failUpload = false;
  release.body = sourceBody;
  await publishRelease(files, { ...environment, PUBLISH_RELEASE: samples.publishDisabled }, execute);
  assert.equal(release.draft, true);
  assert.equal(release.body, expectedBody);
  assert.equal(assets.size, releaseFixture.signedAssetCount);
  assert.equal(remote, undefined);
  assert.equal(validateReleaseTrigger(environment, execute), true);
  assert.equal(validateReleaseTrigger(automatic, execute), true);

  const name = basename(files[0]);
  const original = assets.get(name);
  for (const invalid of [
    { ...original, state: samples.incompleteAssetState },
    { ...original, digest: samples.missingAssetDigest },
    { ...original, digest: `sha256:${samples.mismatchedRevisionDigit.repeat(samples.digestLength)}` },
    { ...original, size: original.size + 1 }
  ]) {
    assets.set(name, invalid);
    const before = mutations.length;
    await assert.rejects(() => publishRelease(files, environment, execute));
    assert.equal(mutations.length, before);
  }
  await publishRelease(files, { ...environment, PUBLISH_RELEASE: samples.publishDisabled, REPLACE_RELEASE_DRAFT: samples.replaceDraftEnabled }, execute);
  assert.deepEqual(mutations.slice(samples.lastTwoMutationsIndex), samples.replacementMutations());
  const corrected = assets.get(name);
  assert.equal(corrected.digest, original.digest);
  assert.equal(corrected.size, original.size);

  assets.set(releaseFixture.extraFile, { ...original, name: releaseFixture.extraFile });
  const before = mutations.length;
  await assert.rejects(() => publishRelease(files, { ...environment, REPLACE_RELEASE_DRAFT: samples.replaceDraftEnabled }, execute));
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
  assert.equal(mutations.at(samples.lastMutationIndex), samples.lastTagMutation);
  omitAfterTag = false;

  await publishRelease(files, automatic, execute);
  assert.deepEqual(mutations.slice(samples.lastTwoMutationsIndex), samples.publicationMutations());
  assert.equal(release.immutable, true);
  assert.equal(validateReleaseTrigger(environment, execute), false);
  const publishedMutations = mutations.length;
  assert.equal(validateReleaseTrigger(automatic, execute), false);

  failTags = true;
  const publishedBody = release.body;
  assert.equal(publishedBody, expectedBody);
  assert.equal(readFileSync(RELEASE_NOTES_PATH, "utf8"), sourceDocument);
  const comparison = `${RELEASE_SOURCE.webOrigin}/${repository}/compare/`;
  for (const body of [publishedBody.replace(samples.lineEndingPattern(), samples.windowsLineSeparator), sourceBody.replace(samples.lineEndingPattern(), samples.windowsLineSeparator)]) {
    release.body = body;
    assert.equal(validateReleaseTrigger(environment, execute), false);
    await publishRelease(files, environment, execute);
  }
  for (const body of [publishedBody + "\nUnexpected text", sourceBody.trimEnd() + footer.replace(comparison, samples.foreignComparisonOrigin), sourceBody.trimEnd() + footer.replace(previousTag, tag), sourceBody.trimEnd() + footer.replace(previousTag, `${previousTag}\n`), sourceBody.trimEnd() + footer.replace(`...${tag}`, `...${previousTag}`), sourceBody.trimEnd() + footer + "\nUnexpected text"]) {
    release.body = body;
    assert.throws(() => validateReleaseTrigger(environment, execute));
    await assert.rejects(() => publishRelease(files, environment, execute));
  }
  release.body = publishedBody;
  failTags = false;

  resolved = samples.mismatchedRevisionDigit.repeat(samples.revisionLength);
  const later = { ...automatic, GITHUB_SHA: resolved };
  assert.equal(validateReleaseTrigger(later, execute), false);
  await assert.rejects(() => publishRelease(files, later, execute));
  assert.throws(() => validateReleaseTrigger({ ...later, GITHUB_EVENT_NAME: samples.manualWorkflowEvent }, execute));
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
  await assert.rejects(() => publishRelease(files, { ...environment, REPLACE_RELEASE_DRAFT: samples.replaceDraftEnabled }, execute));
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
  assert.equal(Object.hasOwn(environment, samples.signingKeyEnvironmentName), false);
  const { payload, signature } = JSON.parse(signer(version, samples.installerFilename, { size: samples.artifactSize, sha256: samples.digestDigit.repeat(samples.digestLength) }));
  assert.equal(verify(samples.signatureAlgorithm, Buffer.from(payload), publicKey, Buffer.from(signature, releaseFixture.signatureEncoding)), true);
  assert.throws(() => workflowUpdateSigner(environment, trust));
});

test(messages.logText("test.distribution.empty-resource-fingerprint"), async (t) => {
  const samples = testData.distributionEmptyResourceFingerprint;
  const directory = mkdtempSync(join(tmpdir(), releaseFixture.scope.bundle));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const file = join(directory, releaseFixture.emptyFile);
  writeFileSync(file, Buffer.alloc(samples.emptyResourceLength));
  await assert.rejects(() => artifactFingerprint(file));
  assert.deepEqual(await artifactFingerprint(file, samples.allowEmptyPolicy()), { file, size: samples.expectedEmptySize, sha256: releaseFixture.emptyDigest });
  await assert.rejects(() => artifactFingerprint(directory, samples.allowEmptyPolicy()));
});
