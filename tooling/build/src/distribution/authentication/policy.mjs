/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { NATIVE_SIGNING } from "../../../config/native-signing.mjs";
import { requirePath } from "../../../../repository/src/filesystem/paths.mjs";
import messages from "../../../../messages/src/catalog.cjs";

function required(environment, variable, pattern) {
  const value = environment[variable];
  if (typeof value !== "string" || !pattern.test(value)) throw new Error(messages.errorText("tooling.build.native_signing_required", variable));

  return value;
}

function macIdentity(value, prefix, team) {
  const suffix = ` (${team})`;
  return typeof value === "string" && value.startsWith(prefix) && value.endsWith(suffix) && value.length > prefix.length + suffix.length;
}

export function nativeSigningPolicy(platform, environment = process.env) {
  const { releaseVariable, requiredValue, schemes, windows, mac } = NATIVE_SIGNING;
  if (environment[releaseVariable] !== requiredValue) return null;

  if (platform === "win32") {
    const thumbprint = required(environment, windows.thumbprintVariable, windows.thumbprint).toUpperCase();
    return { scheme: schemes.win32, thumbprint };
  }
  if (platform === "darwin") {
    const team = required(environment, mac.teamVariable, mac.team);
    const application = environment[mac.applicationVariable];
    const installer = environment[mac.installerVariable];
    if (!macIdentity(application, mac.applicationPrefix, team)) throw new Error(messages.errorText("tooling.build.native_signing_required", mac.applicationVariable));
    if (!macIdentity(installer, mac.installerPrefix, team)) throw new Error(messages.errorText("tooling.build.native_signing_required", mac.installerVariable));
    if (!mac.notaryCredentials.some((group) => group.every((variable) => environment[variable]?.trim()))) throw new Error(messages.errorText("tooling.build.native_notarization_required"));

    return { scheme: schemes.darwin, team, application, installer };
  }
  if (platform === "linux") return { scheme: schemes.linux };

  throw new Error(messages.errorText("tooling.build.native_signing_invalid", platform));
}

/** @param {ReturnType<import("../distribution.mjs").distribution>} target */
export function nativeSigningConfiguration(target, policy, environment = process.env) {
  const configuration = target.configuration;
  if (!policy) return configuration;

  requireNativeAuthentication(target.platform, policy);
  const { windows, mac } = NATIVE_SIGNING;
  if (policy.scheme === NATIVE_SIGNING.schemes.win32) {
    const certificate = environment[windows.certificateVariable] ? {} : { certificateSha1: policy.thumbprint };
    return {
      ...configuration,
      forceCodeSigning: true,
      win: {
        ...configuration.win,
        sign: {
          type: windows.backend,
          signingHashAlgorithms: [windows.digest],
          ...certificate
        },
        signExts: windows.extensions
      }
    };
  }
  if (policy.scheme === NATIVE_SIGNING.schemes.darwin) {
    const entitlements = requirePath(mac.entitlements);
    return {
      ...configuration,
      forceCodeSigning: true,
      mac: {
        ...configuration.mac,
        sign: { identity: policy.application.slice(mac.applicationPrefix.length), hardenedRuntime: true, entitlements, entitlementsInherit: entitlements },
        notarize: true
      },
      pkg: { ...configuration.pkg, identity: policy.installer.slice(mac.installerPrefix.length) }
    };
  }
  return configuration;
}

export function requireNativeAuthentication(platform, evidence) {
  const { schemes, windows, mac } = NATIVE_SIGNING;
  if (!evidence || evidence.scheme !== schemes[platform]) throw new Error(messages.errorText("tooling.build.native_signing_invalid", platform));

  if (platform === "win32" && typeof evidence.thumbprint === "string" && windows.thumbprint.test(evidence.thumbprint)) return;
  if (platform === "darwin" && typeof evidence.team === "string" && mac.team.test(evidence.team) && macIdentity(evidence.application, mac.applicationPrefix, evidence.team) && macIdentity(evidence.installer, mac.installerPrefix, evidence.team)) return;
  if (platform === "linux") return;

  throw new Error(messages.errorText("tooling.build.native_signing_invalid", platform));
}
