/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { artifactFingerprint } from "./artifact-fingerprint.mjs";
import { releaseAssetNames } from "./release-bundle.mjs";
import { ARTIFACT_DIGEST, RELEASE_WORKFLOW } from "../../config/release.mjs";
import { RELEASE_NOTES_PATH } from "../../config/packaging.mjs";
import { PRODUCT_VERSION_PATTERN, RELEASE_SOURCE } from "../../../repository/config/manifest.mjs";
import { MANIFEST_PATH } from "../../../repository/config/paths.mjs";
import { readJson } from "../../../repository/src/metadata/manifest.mjs";
import { requirePath } from "../../../repository/src/filesystem/paths.mjs";
import { run } from "../../../repository/src/execution/process.mjs";
import { temporaryDirectory } from "../../../repository/src/filesystem/temporary.mjs";
import messages from "../../../messages/src/catalog.cjs";

const repository = `${RELEASE_SOURCE.owner}/${RELEASE_SOURCE.repo}`;
const capture = { encoding: /** @type {BufferEncoding} */ ("utf8"), stdio: /** @type {import("node:child_process").StdioOptions} */ (["ignore", "pipe", "inherit"]) };

/** @param {string} tag @param {typeof run} execute */
function releaseTagRevision(tag, execute) {
  const reference = `refs/tags/${tag}`;
  const peeled = `${reference}^{}`;
  const remote = execute("git", ["ls-remote", "--tags", "origin", reference, peeled], capture).stdout.trim();

  const refs = new Map(remote.split(/\r?\n/u).filter(Boolean).map((line) => {
    const [sha, name] = line.split("\t");
    return [name, sha];
  }));
  return refs.get(peeled) ?? refs.get(reference);
}

/** @param {string} tag @param {typeof run} execute @param {string} [releaseId] */
function findRelease(tag, execute, releaseId) {
  if (releaseId) {
    const release = JSON.parse(execute("gh", ["api", `repos/${repository}/releases/${releaseId}`, "--jq", "{id, tag_name} | @json"], capture).stdout);
    if (String(release.id) !== releaseId || release.tag_name !== tag) throw new Error(messages.errorText("tooling.build.release_context"));
    return release;
  }
  const releases = execute("gh", ["api", "--paginate", `repos/${repository}/releases?per_page=${RELEASE_SOURCE.pageSize}`, "--jq", ".[] | {id, tag_name} | @json"], capture).stdout;
  return releases.split(/\r?\n/u).filter(Boolean).map((line) => JSON.parse(line)).find((release) => release.tag_name === tag);
}

/** @param {number|string} id @param {typeof run} execute */
function releaseAssets(id, execute) {
  const output = execute("gh", ["api", "--paginate", `repos/${repository}/releases/${id}/assets?per_page=${RELEASE_SOURCE.pageSize}`, "--jq", ".[] | {name, state, size, digest} | @json"], capture).stdout;
  return new Map(output.split(/\r?\n/u).filter(Boolean).map((line) => {
    const asset = JSON.parse(line);
    return [asset.name, asset];
  }));
}

/** @param {NodeJS.ProcessEnv} environment */
function releaseContext(environment) {
  const { version } = readJson(MANIFEST_PATH);
  const revision = environment[RELEASE_WORKFLOW.revisionVariable];
  if (environment[RELEASE_WORKFLOW.repositoryVariable] !== repository || !revision || !RELEASE_WORKFLOW.revisionPattern.test(revision) || !PRODUCT_VERSION_PATTERN.test(version)) throw new Error(messages.errorText("tooling.build.release_context"));

  const tag = `${RELEASE_SOURCE.tagPrefix}${version}`;
  const releaseId = environment[RELEASE_WORKFLOW.eventVariable] === "release" ? environment[RELEASE_WORKFLOW.releaseIdVariable] : undefined;

  if (environment[RELEASE_WORKFLOW.eventVariable] === "release" && (!releaseId || !/^[1-9]\d*$/u.test(releaseId) || environment[RELEASE_WORKFLOW.refVariable] !== `refs/tags/${tag}`)) throw new Error(messages.errorText("tooling.build.release_context"));
  return { version, revision, tag, releaseId };
}

/** @param {NodeJS.ProcessEnv} environment @param {typeof import("../../../repository/src/execution/process.mjs").run} execute */
export function validateReleaseTrigger(environment = process.env, execute = run) {
  const { revision, tag, releaseId } = releaseContext(environment);
  const remote = releaseTagRevision(tag, execute);
  if ((remote || releaseId) && remote !== revision) throw new Error(messages.errorText("tooling.build.release_tag", tag));
  if (!releaseId) return true;

  const branch = environment[RELEASE_WORKFLOW.defaultBranchVariable];
  if (!branch) throw new Error(messages.errorText("tooling.build.release_context"));
  const resolved = execute("git", ["rev-parse", "--verify", `refs/tags/${tag}^{commit}`], capture).stdout.trim();
  if (resolved !== revision) throw new Error(messages.errorText("tooling.build.release_tag", tag));

  execute("git", ["merge-base", "--is-ancestor", revision, `refs/remotes/origin/${branch}`]);

  findRelease(tag, execute, releaseId);
  const assets = releaseAssets(releaseId, execute);
  const prefix = `${ARTIFACT_DIGEST.algorithm}:`;
  return !releaseAssetNames().every((name) => {
    const asset = assets.get(name);
    return asset?.state === "uploaded" && Number.isSafeInteger(asset.size) && asset.size > 0 && typeof asset.digest === "string" && asset.digest.startsWith(prefix) && ARTIFACT_DIGEST.pattern.test(asset.digest.slice(prefix.length));
  });
}

/** @param {string[]} files @param {NodeJS.ProcessEnv} environment @param {typeof import("../../../repository/src/execution/process.mjs").run} execute */
export async function publishRelease(files, environment = process.env, execute = run) {
  const { version, revision, tag, releaseId } = releaseContext(environment);
  const existing = findRelease(tag, execute, releaseId);
  const remote = releaseTagRevision(tag, execute);
  const args = ["--target", revision];

  if (remote || existing) {
    if (remote !== revision) throw new Error(messages.errorText("tooling.build.release_tag", tag));
    args.push("--verify-tag");
  }

  if (existing) {
    const assets = releaseAssets(existing.id, execute);
    const missing = [];
    for (const file of files) {
      const name = basename(file);
      const asset = assets.get(name);
      if (!asset) {
        missing.push(file);
        continue;
      }

      const { size, sha256 } = await artifactFingerprint(file);
      if (asset.state !== "uploaded" || asset.size !== size || asset.digest !== `${ARTIFACT_DIGEST.algorithm}:${sha256}`) throw new Error(messages.errorText("tooling.build.release_asset_conflict", name));
    }

    if (missing.length) execute("gh", ["release", "upload", tag, ...missing, "--repo", repository]);
    return;
  }

  const document = readFileSync(requirePath(RELEASE_NOTES_PATH), "utf8");
  const end = document.indexOf("\n");
  const title = (end === -1 ? document : document.slice(0, end)).trimEnd();

  if (!title.startsWith(`# [${tag}] `)) throw new Error(messages.errorText("tooling.build.release_heading", tag));

  if (version.includes("-rc.")) args.push("--prerelease", "--latest=false");
  if (environment[RELEASE_WORKFLOW.publishVariable] !== "true") args.push("--draft");

  const directory = temporaryDirectory(RELEASE_WORKFLOW.notesScope);
  try {
    const body = join(directory, RELEASE_WORKFLOW.notesFile);
    writeFileSync(body, end === -1 ? "" : document.slice(end + 1));
    execute("gh", ["release", "create", tag, ...files, "--repo", repository, "--title", title.slice(2), "--notes-file", body, ...args]);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
