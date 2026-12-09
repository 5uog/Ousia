/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { GITHUB_ENVIRONMENT } from "../../repository/config/git.mjs";
import { BUILD_PATHS } from "./paths.mjs";

export const RELEASE_WORKFLOW = Object.freeze({ input: `${BUILD_PATHS.artifacts}/release-input`, signed: `${BUILD_PATHS.artifacts}/release-signed`, inputPrefix: "release-input-", signingKeyVariable: "OUSIA_UPDATE_SIGNING_KEY", policyTokenVariable: "OUSIA_RELEASE_POLICY_TOKEN", publishVariable: "PUBLISH_RELEASE", replaceDraftVariable: "REPLACE_RELEASE_DRAFT", defaultBranchVariable: "RELEASE_DEFAULT_BRANCH", repositoryVariable: GITHUB_ENVIRONMENT.repository, revisionVariable: GITHUB_ENVIRONMENT.revision, eventVariable: GITHUB_ENVIRONMENT.event, refVariable: GITHUB_ENVIRONMENT.ref, outputVariable: GITHUB_ENVIRONMENT.output, buildOutput: "build", revisionPattern: /^[a-f0-9]{40}$/u, releaseIdPattern: /^[1-9]\d*$/u });

export const ARTIFACT_DIGEST = Object.freeze({ algorithm: "sha256", encoding: "hex", pattern: /^[a-f0-9]{64}$/u });
