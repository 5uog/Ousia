/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { NATIVE_SIGNING } from "../../../config/native-signing.mjs";
import { requireNativeAuthentication } from "./policy.mjs";
import { verifyMacAuthentication } from "./macos.mjs";
import { verifyWindowsAuthentication } from "./windows.mjs";

/** @param {ReturnType<import("../distribution.mjs").distribution>} target */
export function verifyNativeAuthentication(target, policy) {
  if (!policy) return null;

  requireNativeAuthentication(target.platform, policy);
  if (policy.scheme === NATIVE_SIGNING.schemes.win32) verifyWindowsAuthentication(target, policy);
  else if (policy.scheme === NATIVE_SIGNING.schemes.darwin) verifyMacAuthentication(target, policy);

  return policy;
}
