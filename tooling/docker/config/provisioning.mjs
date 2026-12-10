/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const NODE_MACHINE = Object.freeze({ x64: "x86_64", arm64: "aarch64" });
export const NPM_SEMVER_PACKAGE = "semver";
export const NPM_PROBE_PATH = "tooling/docker/config/data/npm-probe.json";
export const NPM_TAR_CONTRACT_PATH = "tooling/docker/config/data/npm-tar-contract.json";
export const NPM_TAR_STAGING_PREFIX = "ousia-npm-tar-";

export const NPM_HEADER_PROBE = Object.freeze({ package: "node-gyp", archiveSuffix: "-headers.tar.gz", headerPath: "include/node/node.h", fixture: "tooling/test/javascript/fixtures/node-header.h", cache: "headers", checksumFile: "SHASUMS256.txt", address: "127.0.0.1", port: 0, timeout: 30000, notFound: 404, hash: "sha256" });
