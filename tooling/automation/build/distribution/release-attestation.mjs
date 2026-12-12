/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { basename, posix } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { RELEASE_ATTESTATION } from "../config/attestation.mjs";
import { ARTIFACT_DIGEST, RELEASE_WORKFLOW } from "../config/release.mjs";
import { GITHUB_ENVIRONMENT } from "../../../shared/repository/constants/github-environment.mjs";
import { readJson } from "../../../shared/repository/metadata/manifest.mjs";
import { run } from "../../../shared/repository/execution/process.mjs";
import { releaseTargets } from "./distribution.mjs";
import { releaseAssetNames } from "./release-bundle.mjs";
import { artifactFingerprint } from "./artifact-fingerprint.mjs";
import messages from "../../../shared/messages/catalog.cjs";

export function releaseAttestationMatrix() {
  const signedPath = (file) => posix.join(RELEASE_WORKFLOW.signed, basename(file));

  const include = releaseTargets().map((target) => {
    const assets = releaseAssetNames([target]).map(signedPath).join("\n");
    const installers = target.installers.map(signedPath).join("\n");

    return { target: `${target.platform}-${target.arch}`, assets, installers, sbom: signedPath(target.sbom), predicate: RELEASE_ATTESTATION.predicate.sbom };
  });

  return { include };
}

/** @param {NodeJS.ProcessEnv} environment */
function attestationContext(environment) {
  const { repository, workflow, runOrigin, attemptSegment, runIdPattern } = RELEASE_ATTESTATION;
  const revision = environment[GITHUB_ENVIRONMENT.revision];
  const ref = environment[GITHUB_ENVIRONMENT.ref];
  const runId = environment[GITHUB_ENVIRONMENT.runId];

  if (environment[GITHUB_ENVIRONMENT.repository] !== repository || !revision || !RELEASE_WORKFLOW.revisionPattern.test(revision) || !ref || !runId || !runIdPattern.test(runId)) {
    throw new Error(messages.errorText("tooling.build.release_attestation_context"));
  }

  return { repository, workflow, revision, ref, runPrefix: `${runOrigin}/${runId}/${attemptSegment}/` };
}

/**
 * @param {string} file
 * @param {string} predicateType
 * @param {ReturnType<typeof attestationContext>} context
 * @param {typeof import("../../../shared/repository/execution/process.mjs").run} execute
 * @param {unknown} [inventory]
 */
async function verifyAttestation(file, predicateType, context, execute, inventory) {
  const { cli, predicateMaxBytes, runIdPattern } = RELEASE_ATTESTATION;
  const { sha256 } = await artifactFingerprint(file);
  const name = basename(file);
  const identity = [cli.repository, context.repository, cli.workflow, context.workflow, cli.sourceDigest, context.revision, cli.sourceRef, context.ref];
  const policy = [cli.predicate, predicateType, ...cli.algorithm, cli.runner];
  const args = [...cli.verify, file, ...identity, ...policy, ...cli.format, cli.query, cli.result, cli.limitArgument, String(cli.limit)];

  const output = execute(cli.command, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    maxBuffer: predicateMaxBytes * (cli.limit + 1)
  }).stdout;

  let results;
  try {
    results = JSON.parse(output);
  } catch (error) {
    throw new Error(messages.errorText("tooling.build.release_attestation", name, predicateType), { cause: error });
  }

  const valid = Array.isArray(results) && results.some((result) => {
    if (typeof result?.runInvocationURI !== "string" || !result.runInvocationURI.startsWith(context.runPrefix) || !runIdPattern.test(result.runInvocationURI.slice(context.runPrefix.length))) return false;
    if (!Array.isArray(result.subjects) || !result.subjects.some((subject) => subject?.name === name && subject.digest?.[ARTIFACT_DIGEST.algorithm] === sha256)) return false;

    return inventory === undefined || isDeepStrictEqual(result.predicate, inventory);
  });

  if (!valid) throw new Error(messages.errorText("tooling.build.release_attestation", name, predicateType));
}

/**
 * @param {string[]} files Files returned by the existing release-bundle verification.
 * @param {NodeJS.ProcessEnv} environment
 * @param {typeof import("../../../shared/repository/execution/process.mjs").run} execute
 */
export async function verifyReleaseAttestations(files, environment = process.env, execute = run) {
  const context = attestationContext(environment);
  const expected = releaseAssetNames();
  const assets = new Map(files.map((file) => [basename(file), file]));

  if (files.length !== expected.length || assets.size !== expected.length || expected.some((name) => !assets.has(name))) {
    throw new Error(messages.errorText("tooling.build.update_signing_report"));
  }

  for (const file of files) await verifyAttestation(file, RELEASE_ATTESTATION.predicate.provenance, context, execute);

  for (const target of releaseTargets()) {
    const inventory = readJson(assets.get(basename(target.sbom)));

    for (const installer of target.installers) {
      await verifyAttestation(assets.get(basename(installer)), RELEASE_ATTESTATION.predicate.sbom, context, execute, inventory);
    }
  }
}
