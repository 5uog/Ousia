/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const NODE_MACHINE = Object.freeze({ x64: "x86_64", arm64: "aarch64" });
export const NPM_SEMVER_PACKAGE = "semver";
export const NPM_PROBE_PATH = "tooling/automation/docker/fixtures/data/npm-probe.json";
export const NPM_PROBE_SOURCE_PATH = "tooling/automation/docker/fixtures/data/npm-probe-source.json";
export const NPM_PROBE_OPTIONS = Object.freeze(["--offline", "--ignore-scripts", "--no-audit", "--no-fund"]);
