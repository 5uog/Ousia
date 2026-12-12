/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { artifactFingerprint } from "./artifact-fingerprint.mjs";
import { releaseAssetNames } from "./release-bundle.mjs";
import { publicationNotes } from "./release-notes.mjs";
import { ARTIFACT_DIGEST, RELEASE_PUBLICATION, RELEASE_WORKFLOW } from "../config/release.mjs";
import { RELEASE_NOTES_PATH } from "../config/packaging.mjs";
import { PRODUCT_VERSION_PATTERN, RELEASE_SOURCE } from "../../../shared/repository/config/manifest.mjs";
import { GIT } from "../../../shared/repository/config/git.mjs";
import { MANIFEST_PATH } from "../../../shared/repository/config/paths.mjs";
import { readJson } from "../../../shared/repository/metadata/manifest.mjs";
import { requirePath } from "../../../shared/repository/filesystem/paths.mjs";
import { run } from "../../../shared/repository/execution/process.mjs";
import { compareVersions, parseReleaseHeading, parseVersion } from "../../../../src/helpers/version.ts";
import messages from "../../../shared/messages/catalog.cjs";

const { repository, capture } = RELEASE_PUBLICATION;

/** @param {string} path @param {typeof run} execute @param {string[]} args */
function api(path, execute, args = []) {
  return JSON.parse(execute("gh", ["api", `repos/${repository}/${path}`, ...args], capture).stdout);
}

/** @param {string} path @param {typeof run} execute @param {string} expression */
function list(path, execute, expression = ".[]") {
  const output = execute("gh", ["api", "--paginate", `repos/${repository}/${path}`, "--jq", `${expression} | @json`], capture).stdout;

  return output.split(/\r?\n/u).filter(Boolean).map((line) => JSON.parse(line));
}

/** @param {string} tag @param {typeof run} execute */
function releaseTagRevision(tag, execute) {
  const reference = `refs/tags/${tag}`;
  const refs = list(`git/matching-refs/tags/${tag}`, execute).filter((entry) => entry.ref === reference);
  if (refs.length > 1) throw new Error(messages.errorText("tooling.build.release_tag", tag));
  if (!refs.length) return undefined;

  let object = refs[0].object;
  const visited = new Set();
  while (object?.type === "tag") {
    if (!RELEASE_WORKFLOW.revisionPattern.test(object.sha) || visited.has(object.sha)) throw new Error(messages.errorText("tooling.build.release_tag", tag));
    visited.add(object.sha);
    object = api(`git/tags/${object.sha}`, execute).object;
  }

  if (object?.type !== "commit" || !RELEASE_WORKFLOW.revisionPattern.test(object.sha)) throw new Error(messages.errorText("tooling.build.release_tag", tag));
  return object.sha;
}

/** @param {string} tag @param {typeof run} execute */
function findRelease(tag, execute) {
  const matches = list(`releases?per_page=${RELEASE_SOURCE.pageSize}`, execute, `.[] | select(.tag_name == ${JSON.stringify(tag)})`).filter((release) => release.tag_name === tag);
  if (matches.length > 1) throw new Error(messages.errorText("tooling.build.release_context"));

  return matches[0];
}

/** @param {number} id @param {typeof run} execute */
function releaseAssets(id, execute) {
  const entries = list(`releases/${id}/assets?per_page=${RELEASE_SOURCE.pageSize}`, execute);
  const assets = new Map(entries.map((asset) => [asset.name, asset]));
  if (entries.length !== assets.size) throw new Error(messages.errorText("tooling.build.release_context"));

  return assets;
}

/** @param {NodeJS.ProcessEnv} environment @param {typeof run} execute */
function releaseContext(environment, execute) {
  const { version } = readJson(MANIFEST_PATH);
  const revision = environment[RELEASE_WORKFLOW.revisionVariable];
  const branch = environment[RELEASE_WORKFLOW.defaultBranchVariable];
  const event = environment[RELEASE_WORKFLOW.eventVariable];
  if (environment[RELEASE_WORKFLOW.repositoryVariable] !== repository || (event !== "workflow_dispatch" && event !== "push") || !branch || environment[RELEASE_WORKFLOW.refVariable] !== `refs/heads/${branch}` || !revision || !RELEASE_WORKFLOW.revisionPattern.test(revision) || !PRODUCT_VERSION_PATTERN.test(version)) throw new Error(messages.errorText("tooling.build.release_context"));

  const resolved = execute(GIT.command, GIT.revision, capture).stdout.trim();
  if (resolved !== revision) throw new Error(messages.errorText("tooling.build.release_context"));

  const tag = `${RELEASE_SOURCE.tagPrefix}${version}`;
  const document = readFileSync(requirePath(RELEASE_NOTES_PATH), "utf8");
  const end = document.indexOf("\n");
  const heading = parseReleaseHeading(document, version, RELEASE_SOURCE.tagPrefix, PRODUCT_VERSION_PATTERN);

  if (!heading) throw new Error(messages.errorText("tooling.build.release_heading", tag));

  return { revision, tag, firstVersion: heading.label.split(" – ", 1)[0].slice(RELEASE_SOURCE.tagPrefix.length), title: `[${heading.label}] ${heading.subtitle}`, body: end === -1 ? "" : document.slice(end + 1), prerelease: Boolean(parseVersion(version, PRODUCT_VERSION_PATTERN)?.rc.length) };
}

/** @param {ReturnType<typeof releaseContext>} context @param {typeof run} execute */
function checkTag(context, execute) {
  const remote = releaseTagRevision(context.tag, execute);
  if (remote !== undefined && remote !== context.revision) throw new Error(messages.errorText("tooling.build.release_tag", context.tag));

  return remote;
}

/** @param {unknown} body @param {ReturnType<typeof releaseContext>} context */
function matchesReleaseBody(body, context) {
  if (typeof body !== "string") return false;

  const actual = body.replace(/\r\n/gu, "\n").trim();
  const expected = context.body.replace(/\r\n/gu, "\n").trim();
  if (actual === expected) return true;

  const prefix = `${expected}${RELEASE_PUBLICATION.comparisonPrefix}${RELEASE_SOURCE.tagPrefix}`.trimStart();
  const suffix = `${RELEASE_PUBLICATION.comparisonSeparator}${context.tag}`;
  if (!actual.startsWith(prefix) || !actual.endsWith(suffix)) return false;

  const previous = actual.slice(prefix.length, -suffix.length);

  return previous === previous.trim() && compareVersions(previous, context.firstVersion, PRODUCT_VERSION_PATTERN) === -1;
}

/** @param {any} release @param {ReturnType<typeof releaseContext>} context */
function checkMetadata(release, context) {
  if (!release || !RELEASE_WORKFLOW.releaseIdPattern.test(String(release.id)) || release.tag_name !== context.tag || release.name !== context.title || !matchesReleaseBody(release.body ?? "", context) || release.prerelease !== context.prerelease || typeof release.draft !== "boolean") throw new Error(messages.errorText("tooling.build.release_context"));

  if (release.draft && (release.target_commitish !== context.revision || release.immutable === true)) throw new Error(messages.errorText("tooling.build.release_context"));
}

/** @param {any} asset */
function validAsset(asset) {
  const prefix = `${ARTIFACT_DIGEST.algorithm}:`;

  return asset?.state === "uploaded" && Number.isSafeInteger(asset.size) && asset.size > 0 && typeof asset.digest === "string" && asset.digest.startsWith(prefix) && ARTIFACT_DIGEST.pattern.test(asset.digest.slice(prefix.length));
}

/** @param {Map<string, any>} assets @param {string[]} expected */
function checkInventory(assets, expected) {
  if (assets.size !== expected.length || expected.some((name) => !validAsset(assets.get(name)))) throw new Error(messages.errorText("tooling.build.release_inventory"));
}

/** @param {NodeJS.ProcessEnv} environment @param {typeof run} execute */
function checkPolicy(environment, execute) {
  const token = environment[RELEASE_WORKFLOW.policyTokenVariable];
  if (!token) throw new Error(messages.errorText("tooling.build.release_policy"));

  const childEnvironment = { ...process.env, GH_TOKEN: token };
  delete childEnvironment[RELEASE_WORKFLOW.policyTokenVariable];
  const result = JSON.parse(execute("gh", ["api", `repos/${repository}/immutable-releases`], { ...capture, env: childEnvironment }).stdout);
  if (result.enabled !== true) throw new Error(messages.errorText("tooling.build.release_policy"));
}

/** @param {NodeJS.ProcessEnv} environment @param {typeof run} execute */
export function validateReleaseTrigger(environment = process.env, execute = run) {
  const context = releaseContext(environment, execute);
  const release = findRelease(context.tag, execute);
  const published = release?.draft === false;
  const remote = environment[RELEASE_WORKFLOW.eventVariable] === "push" && published ? releaseTagRevision(context.tag, execute) : checkTag(context, execute);
  if (!release) return true;

  checkMetadata(release, context);
  if (release.draft) return true;

  if (remote === undefined || release.immutable !== true) throw new Error(messages.errorText("tooling.build.release_policy"));
  checkInventory(releaseAssets(release.id, execute), releaseAssetNames());

  return false;
}

/** @param {any} release @param {ReturnType<typeof releaseContext>} context @param {typeof run} execute */
function currentDraft(release, context, execute) {
  const current = api(`releases/${release.id}`, execute);
  checkMetadata(current, context);
  if (current.id !== release.id || !current.draft) throw new Error(messages.errorText("tooling.build.release_context"));
  checkTag(context, execute);

  return current;
}

/** @param {Map<string, any>} assets @param {Map<string, Awaited<ReturnType<typeof artifactFingerprint>>>} expected */
function conflictingAssets(assets, expected) {
  const conflicts = [];
  for (const [name, asset] of assets) {
    const record = expected.get(name);
    if (!record) throw new Error(messages.errorText("tooling.build.release_asset_conflict", name));
    if (!validAsset(asset) || asset.size !== record.size || asset.digest !== `${ARTIFACT_DIGEST.algorithm}:${record.sha256}`) conflicts.push(asset);
  }

  return conflicts;
}

/** @param {Map<string, any>} assets @param {Map<string, Awaited<ReturnType<typeof artifactFingerprint>>>} expected */
function missingAssets(assets, expected) {
  const conflicts = conflictingAssets(assets, expected);
  if (conflicts.length) throw new Error(messages.errorText("tooling.build.release_asset_conflict", conflicts[0].name));

  return [...expected].filter(([name]) => !assets.has(name)).map(([, record]) => record.file);
}

/** @param {string[]} files @param {NodeJS.ProcessEnv} environment @param {typeof run} execute */
export async function publishRelease(files, environment = process.env, execute = run) {
  const context = releaseContext(environment, execute);
  const remote = checkTag(context, execute);
  const names = releaseAssetNames();
  const expected = new Map();

  for (const file of files) {
    const name = basename(file);
    if (!names.includes(name) || expected.has(name)) throw new Error(messages.errorText("tooling.build.release_inventory"));
    expected.set(name, await artifactFingerprint(file));
  }

  if (expected.size !== names.length) throw new Error(messages.errorText("tooling.build.release_inventory"));

  let release = findRelease(context.tag, execute);
  if (release) {
    checkMetadata(release, context);
    if (!release.draft) {
      if (remote !== context.revision || release.immutable !== true) throw new Error(messages.errorText("tooling.build.release_policy"));
      const assets = releaseAssets(release.id, execute);
      checkInventory(assets, names);
      if (missingAssets(assets, expected).length) throw new Error(messages.errorText("tooling.build.release_inventory"));
      return;
    }
  }

  checkPolicy(environment, execute);
  const tags = list(RELEASE_PUBLICATION.tagsPath, execute).map((entry) => entry?.name);
  if (tags.some((tag) => typeof tag !== "string")) throw new Error(messages.errorText("tooling.build.release_context"));

  const body = publicationNotes(context.body, context.firstVersion, context.tag, context.prerelease, tags);
  if (!release) {
    release = api("releases", execute, ["--method", "POST", "--raw-field", `tag_name=${context.tag}`, "--raw-field", `target_commitish=${context.revision}`, "--raw-field", `name=${context.title}`, "--raw-field", `body=${body}`, "--field", "draft=true", "--field", `prerelease=${context.prerelease}`, "--raw-field", "make_latest=false"]);
  }

  currentDraft(release, context, execute);
  const draftAssets = releaseAssets(release.id, execute);
  const conflicts = conflictingAssets(draftAssets, expected);

  for (const asset of conflicts) {
    if (environment[RELEASE_WORKFLOW.replaceDraftVariable] !== "true" || !RELEASE_WORKFLOW.releaseIdPattern.test(String(asset.id))) throw new Error(messages.errorText("tooling.build.release_asset_conflict", asset.name));
    currentDraft(release, context, execute);
    const current = releaseAssets(release.id, execute).get(asset.name);
    if (current?.id !== asset.id || current.state !== asset.state || current.size !== asset.size || current.digest !== asset.digest) throw new Error(messages.errorText("tooling.build.release_asset_conflict", asset.name));

    execute("gh", ["api", "--method", "DELETE", `repos/${repository}/releases/assets/${asset.id}`]);
  }

  const missing = missingAssets(releaseAssets(release.id, execute), expected);

  for (const file of missing) {
    currentDraft(release, context, execute);
    execute("gh", ["release", "upload", context.tag, file, "--repo", repository]);
  }

  const draft = currentDraft(release, context, execute);
  const assets = releaseAssets(release.id, execute);
  checkInventory(assets, names);
  if (missingAssets(assets, expected).length) throw new Error(messages.errorText("tooling.build.release_inventory"));

  if (environment[RELEASE_WORKFLOW.publishVariable] !== "true") {
    if (draft.body !== body) {
      const updated = api(`releases/${release.id}`, execute, ["--method", "PATCH", "--raw-field", `body=${body}`]);
      checkMetadata(updated, context);
      if (updated.id !== release.id || !updated.draft || updated.body !== body) throw new Error(messages.errorText("tooling.build.release_context"));
    }

    return;
  }

  checkPolicy(environment, execute);
  if (checkTag(context, execute) === undefined) {
    api("git/refs", execute, ["--method", "POST", "--raw-field", `ref=refs/tags/${context.tag}`, "--raw-field", `sha=${context.revision}`]);
  }
  if (checkTag(context, execute) !== context.revision) throw new Error(messages.errorText("tooling.build.release_tag", context.tag));

  currentDraft(release, context, execute);
  const finalAssets = releaseAssets(release.id, execute);
  checkInventory(finalAssets, names);
  if (missingAssets(finalAssets, expected).length) throw new Error(messages.errorText("tooling.build.release_inventory"));

  checkPolicy(environment, execute);
  const published = api(`releases/${release.id}`, execute, ["--method", "PATCH", "--raw-field", `body=${body}`, "--field", "draft=false", "--raw-field", `make_latest=${context.prerelease ? "false" : "true"}`]);
  checkMetadata(published, context);
  if (published.id !== release.id || published.body !== body || published.draft || published.immutable !== true || checkTag(context, execute) !== context.revision) throw new Error(messages.errorText("tooling.build.release_policy"));
  const publishedAssets = releaseAssets(release.id, execute);
  checkInventory(publishedAssets, names);
  if (missingAssets(publishedAssets, expected).length) throw new Error(messages.errorText("tooling.build.release_inventory"));
}
