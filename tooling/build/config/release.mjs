/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { BUILD_PATHS } from "./paths.mjs";

export const RELEASE_WORKFLOW = Object.freeze({ input: `${BUILD_PATHS.artifacts}/release-input`, signed: `${BUILD_PATHS.artifacts}/release-signed`, inputPrefix: "release-input-", signingKeyVariable: "OUSIA_UPDATE_SIGNING_KEY", publishVariable: "PUBLISH_RELEASE", repositoryVariable: "GITHUB_REPOSITORY", revisionVariable: "GITHUB_SHA", eventVariable: "GITHUB_EVENT_NAME", refVariable: "GITHUB_REF", defaultBranchVariable: "RELEASE_DEFAULT_BRANCH", releaseIdVariable: "RELEASE_ID", outputVariable: "GITHUB_OUTPUT", buildOutput: "build", revisionPattern: /^[a-f0-9]{40}$/u, notesScope: "release-notes", notesFile: "notes.md" });

export const ARTIFACT_DIGEST = Object.freeze({ algorithm: "sha256", encoding: "hex", pattern: /^[a-f0-9]{64}$/u });
