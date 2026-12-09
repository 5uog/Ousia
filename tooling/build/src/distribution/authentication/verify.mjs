/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { requireNativeAuthentication } from "./policy.mjs";
import { verifyMacAuthentication } from "./macos.mjs";
import { verifyWindowsAuthentication } from "./windows.mjs";

/** @param {ReturnType<import("../distribution.mjs").distribution>} target */
export function verifyNativeAuthentication(target, policy) {
  if (!policy) return null;

  requireNativeAuthentication(target.platform, policy);
  if (target.platform === "win32") verifyWindowsAuthentication(target, policy);
  else if (target.platform === "darwin") verifyMacAuthentication(target, policy);

  return policy;
}
