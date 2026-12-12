/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../shared/messages/cli-language.mjs";

import { appendFileSync } from "node:fs";

import { collectReleaseTarget, signReleaseBundle, verifyReleaseBundle } from "../../distribution/release-bundle.mjs";
import { publishRelease, validateReleaseTrigger } from "../../distribution/release-publication.mjs";
import { releaseAttestationMatrix, verifyReleaseAttestations } from "../../distribution/release-attestation.mjs";
import { RELEASE_ATTESTATION } from "../../config/attestation.mjs";
import { RELEASE_WORKFLOW } from "../../config/release.mjs";
import { RELEASE_SOURCE } from "../../../../shared/repository/config/manifest.mjs";
import { updateSigner, workflowUpdateSigner } from "../../distribution/update-signature.mjs";
import { displayProjectPath } from "../../../../shared/repository/filesystem/paths.mjs";
import messages from "../../../../shared/messages/catalog.cjs";

const [command, input, output, ...extra] = process.argv.slice(2);
if (command === "collect" && input && !output && extra.length === 0) await collectReleaseTarget(input);
else if (command === "sign" && input && output && extra.length === 0) {
  for (const file of await signReleaseBundle(input, output, updateSigner())) if (file.endsWith(RELEASE_SOURCE.signatureSuffix)) console.log(messages.logText("tooling.build.update_signed", displayProjectPath(file)));
} else if (command === "verify" && input && !output && extra.length === 0) await verifyReleaseBundle(input);
else if (command === "workflow-sign" && !input) {
  for (const file of await signReleaseBundle(RELEASE_WORKFLOW.input, RELEASE_WORKFLOW.signed, workflowUpdateSigner())) if (file.endsWith(RELEASE_SOURCE.signatureSuffix)) console.log(messages.logText("tooling.build.update_signed", displayProjectPath(file)));
} else if (command === RELEASE_ATTESTATION.matrixCommand && !input) {
  const output = process.env[RELEASE_WORKFLOW.outputVariable];
  if (!output) throw new Error(messages.errorText("tooling.build.release_attestation_context"));

  appendFileSync(output, `${RELEASE_ATTESTATION.matrixOutput}=${JSON.stringify(releaseAttestationMatrix())}\n`);
} else if (command === "workflow-preflight" && !input) {
  const output = process.env[RELEASE_WORKFLOW.outputVariable];
  if (!output) throw new Error(messages.errorText("tooling.build.release_context"));
  appendFileSync(output, `${RELEASE_WORKFLOW.buildOutput}=${validateReleaseTrigger()}\n`);
} else if (command === "workflow-publish" && !input) {
  const environment = { ...process.env };
  delete process.env[RELEASE_WORKFLOW.policyTokenVariable];

  const files = await verifyReleaseBundle(RELEASE_WORKFLOW.signed);
  await verifyReleaseAttestations(files);

  await publishRelease(files, environment);
} else throw new Error(messages.errorText("tooling.invalid", process.argv.slice(2).join(" ")));
