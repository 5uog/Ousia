/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { artifactFingerprint } from "./artifact-fingerprint.mjs";
import { RELEASE_WORKFLOW } from "../../config/release.mjs";
import { RELEASE_NOTES_PATH } from "../../config/packaging.mjs";
import { PRODUCT_VERSION_PATTERN, RELEASE_SOURCE } from "../../../repository/config/manifest.mjs";
import { MANIFEST_PATH } from "../../../repository/config/paths.mjs";
import { readJson } from "../../../repository/src/manifest.mjs";
import { requirePath } from "../../../repository/src/paths.mjs";
import { run } from "../../../repository/src/process.mjs";
import { temporaryDirectory } from "../../../repository/src/temporary.mjs";
import messages from "../../../messages/src/catalog.cjs";

const repository = `${RELEASE_SOURCE.owner}/${RELEASE_SOURCE.repo}`;

/** @param {string[]} files @param {NodeJS.ProcessEnv} environment @param {typeof import("../../../repository/src/process.mjs").run} execute */
export async function publishRelease(files, environment = process.env, execute = run) {
  const { version } = readJson(MANIFEST_PATH);
  const revision = environment[RELEASE_WORKFLOW.revisionVariable];
  if (environment[RELEASE_WORKFLOW.repositoryVariable] !== repository || !revision || !RELEASE_WORKFLOW.revisionPattern.test(revision) || !PRODUCT_VERSION_PATTERN.test(version)) throw new Error(messages.errorText("tooling.build.release_context"));

  const tag = `${RELEASE_SOURCE.tagPrefix}${version}`;
  const capture = { encoding: /** @type {BufferEncoding} */ ("utf8"), stdio: /** @type {import("node:child_process").StdioOptions} */ (["ignore", "pipe", "inherit"]) };
  const releases = execute("gh", ["api", "--paginate", `repos/${repository}/releases?per_page=${RELEASE_SOURCE.pageSize}`, "--jq", ".[] | {id, tag_name} | @json"], capture).stdout;
  const existing = releases.split(/\r?\n/u).filter(Boolean).map((line) => JSON.parse(line)).find((release) => release.tag_name === tag);

  const reference = `refs/tags/${tag}`;
  const peeled = `${reference}^{}`;
  const remote = execute("git", ["ls-remote", "--tags", "origin", reference, peeled], capture).stdout.trim();
  const args = ["--target", revision];
  if (remote || existing) {
    const refs = new Map(remote.split(/\r?\n/u).map((line) => {
      const [sha, name] = line.split("\t");
      return [name, sha];
    }));
    if ((refs.get(peeled) ?? refs.get(reference)) !== revision) throw new Error(messages.errorText("tooling.build.release_tag", tag));
    args.push("--verify-tag");
  }
  if (existing) {
    const output = execute("gh", ["api", "--paginate", `repos/${repository}/releases/${existing.id}/assets?per_page=${RELEASE_SOURCE.pageSize}`, "--jq", ".[] | {name, state, size, digest} | @json"], capture).stdout;
    const assets = new Map(output.split(/\r?\n/u).filter(Boolean).map((line) => {
      const asset = JSON.parse(line);
      return [asset.name, asset];
    }));
    const missing = [];
    for (const file of files) {
      const name = basename(file);
      const asset = assets.get(name);
      if (!asset) {
        missing.push(file);
        continue;
      }

      const { size, sha256 } = await artifactFingerprint(file);
      if (asset.state !== "uploaded" || asset.size !== size || asset.digest !== `sha256:${sha256}`) throw new Error(messages.errorText("tooling.build.release_asset_conflict", name));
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
