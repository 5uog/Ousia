/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/** @param {{packaged: boolean, version: string, platform: string, architecture: string, systemVersion: string, versions: Record<string, string>, initialClipboardText: string}} options */
export function createBuildInfoDependencies({ packaged, version, platform, architecture, systemVersion, versions, initialClipboardText }) {
  let copied = initialClipboardText;
  const app = {
    isPackaged: packaged,
    getVersion: () => version
  };
  const clipboard = {
    /** @param {string} value */
    writeText(value) {
      copied = value;
    }
  };
  const runtimeProcess = {
    platform,
    arch: architecture,
    getSystemVersion: () => systemVersion,
    versions
  };

  return {
    electron: { app, clipboard },
    runtimeProcess,
    clipboardText: () => copied
  };
}
