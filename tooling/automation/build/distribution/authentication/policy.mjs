/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { NATIVE_SIGNING } from "../../config/native-signing.mjs";
import { requirePath } from "../../../../shared/repository/filesystem/paths.mjs";
import messages from "../../../../shared/messages/catalog.cjs";

function required(environment, variable, pattern) {
  const value = environment[variable];
  if (typeof value !== "string" || !pattern.test(value)) throw new Error(messages.errorText("tooling.build.native_signing_required", variable));

  return value;
}

function macIdentity(value, prefix, team) {
  const suffix = ` (${team})`;
  return typeof value === "string" && value.startsWith(prefix) && value.endsWith(suffix) && value.length > prefix.length + suffix.length;
}

function signingMode(platform, variable, environment) {
  const { schemes, unsignedScheme } = NATIVE_SIGNING;
  const mode = environment[variable] || unsignedScheme;
  if (mode !== unsignedScheme && mode !== schemes[platform]) throw new Error(messages.errorText("tooling.build.native_signing_invalid", platform));

  return mode;
}

export function releaseAuthenticationPolicy(platform, environment = process.env) {
  const { schemes, unsignedScheme, windows, mac } = NATIVE_SIGNING;
  if (platform === "win32") {
    const scheme = signingMode(platform, windows.modeVariable, environment);
    if (scheme === unsignedScheme) return { scheme };

    const thumbprint = required(environment, windows.thumbprintVariable, windows.thumbprint).toUpperCase();
    return { scheme, thumbprint };
  }
  if (platform === "darwin") {
    const scheme = signingMode(platform, mac.modeVariable, environment);
    if (scheme === unsignedScheme) return { scheme };

    const team = required(environment, mac.teamVariable, mac.team);
    const application = environment[mac.applicationVariable];
    const installer = environment[mac.installerVariable];
    if (!macIdentity(application, mac.applicationPrefix, team)) throw new Error(messages.errorText("tooling.build.native_signing_required", mac.applicationVariable));
    if (!macIdentity(installer, mac.installerPrefix, team)) throw new Error(messages.errorText("tooling.build.native_signing_required", mac.installerVariable));

    return { scheme, team, application, installer };
  }
  if (platform === "linux") return { scheme: schemes.linux };

  throw new Error(messages.errorText("tooling.build.native_signing_invalid", platform));
}

export function nativeSigningPolicy(platform, environment = process.env) {
  const { releaseVariable, requiredValue, schemes, mac } = NATIVE_SIGNING;
  if (environment[releaseVariable] !== requiredValue) return null;

  const policy = releaseAuthenticationPolicy(platform, environment);
  if (policy.scheme === schemes.darwin && !mac.notaryCredentials.some((group) => group.every((variable) => environment[variable]?.trim()))) throw new Error(messages.errorText("tooling.build.native_notarization_required"));

  return policy;
}

export function nativeSigningEnvironment(environment = process.env) {
  const { certificateVariable, windows, mac } = NATIVE_SIGNING;
  const result = { ...environment };

  for (const variable of [certificateVariable, windows.certificateVariable, mac.installerCertificateVariable]) {
    if (result[variable]?.trim() === "") delete result[variable];
  }

  return result;
}

/** @param {ReturnType<import("../distribution.mjs").distribution>} target */
export function nativeSigningConfiguration(target, policy, environment = process.env) {
  const configuration = target.configuration;
  if (!policy) return configuration;

  requireNativeAuthentication(target.platform, policy);
  const { schemes, unsignedScheme, windows, mac } = NATIVE_SIGNING;
  if (policy.scheme === unsignedScheme) {
    if (target.platform === "win32") return {
      ...configuration,
      win: { ...configuration.win, sign: false }
    };

    return {
      ...configuration,
      mac: { ...configuration.mac, ...mac.adHoc }
    };
  }
  if (policy.scheme === schemes.win32) {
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
  if (policy.scheme === schemes.darwin) {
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
  const { schemes, unsignedScheme, windows, mac } = NATIVE_SIGNING;
  if (evidence?.scheme === unsignedScheme && (platform === "win32" || platform === "darwin") && Object.keys(evidence).length === 1) return;

  if (!evidence || evidence.scheme !== schemes[platform]) throw new Error(messages.errorText("tooling.build.native_signing_invalid", platform));

  if (platform === "win32" && typeof evidence.thumbprint === "string" && windows.thumbprint.test(evidence.thumbprint)) return;
  if (platform === "darwin" && typeof evidence.team === "string" && mac.team.test(evidence.team) && macIdentity(evidence.application, mac.applicationPrefix, evidence.team) && macIdentity(evidence.installer, mac.installerPrefix, evidence.team)) return;
  if (platform === "linux") return;

  throw new Error(messages.errorText("tooling.build.native_signing_invalid", platform));
}
