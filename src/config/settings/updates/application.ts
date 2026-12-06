/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import { isReleaseVersion } from "./release";

export type UpdateApplyRequest = Readonly<{
  version: string;
  name: string;
  revision: number
}>;

export type UpdateApplyState = Readonly<{
  capability: "none" | "manual" | "restart";
  phase: "idle" | "reserved" | "applying"
}>;

export const INITIAL_UPDATE_APPLY: UpdateApplyState = Object.freeze({ capability: "none", phase: "idle" });

export function isUpdateApplyRequest(value: unknown): value is UpdateApplyRequest {
  return exactRecord(value, ["version", "name", "revision"]) && isReleaseVersion(value.version) && typeof value.name === "string" && isNonnegativeInteger(value.revision);
}
