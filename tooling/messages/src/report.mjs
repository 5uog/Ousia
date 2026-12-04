/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import messages from "./catalog.cjs";

export function pending(path) {
  console.log(messages.logText("tooling.pending", path));
}

export function verified(id, ...values) {
  console.log(messages.logText("tooling.verified", messages.logText(id, ...values)));
}
