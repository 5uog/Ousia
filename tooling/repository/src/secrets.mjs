/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { privateKey, serviceToken, credentialAssignment } from "../config/secrets.mjs";

export function containsSecret(text) {
  return privateKey.test(text) || serviceToken.test(text) || credentialAssignment.test(text);
}
