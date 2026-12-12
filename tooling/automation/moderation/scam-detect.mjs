/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PRODUCT_VERSION_PATTERN, RELEASE_SOURCE } from "../../shared/repository/config/manifest.mjs";
import { SCAM_RULES, SCAM_GUARD } from "./config/scam.mjs";
import { SCAM_FINDINGS } from "./constants/findings.mjs";

/** @param {string} value */
export function officialReleaseUrl(value) {
  try {
    const url = new URL(value);
    if (url.origin !== RELEASE_SOURCE.webOrigin || url.username || url.password || SCAM_RULES.encodedSeparator.test(url.pathname)) return false;

    const release = SCAM_GUARD.releaseRoute;
    const [owner, repository, section, ...route] = url.pathname.replace(/^\//u, "").replace(/\/$/u, "").split("/");
    if (owner?.toLowerCase() !== RELEASE_SOURCE.owner.toLowerCase() || repository?.toLowerCase() !== RELEASE_SOURCE.repo.toLowerCase() || section !== release.section) return false;

    const validTag = (tag) => typeof tag === "string" && tag.startsWith(RELEASE_SOURCE.tagPrefix) && PRODUCT_VERSION_PATTERN.test(tag.slice(RELEASE_SOURCE.tagPrefix.length));
    if (!route.length || route.length === 1 && route[0] === release.latest) return true;
    if (route.length === 2 && route[0] === release.tag) return validTag(route[1]);
    if (route.length === 3 && route[2] && route[2] !== "." && route[2] !== "..") return route[0] === release.download && validTag(route[1]) || route[0] === release.latest && route[1] === release.download;
    return false;
  } catch {
    return false;
  }
}

/** @param {string} text */
function operativeText(text) {
  const lines = text.normalize(SCAM_GUARD.normalization).split(/\r?\n/u);
  const reporting = lines.some((line) => !SCAM_RULES.quote.test(line) && SCAM_RULES.reporting.test(line));
  let fence = "";
  const retained = [];

  for (const line of lines) {
    const boundary = SCAM_RULES.fence.exec(line)?.[1];
    if (boundary) {
      if (!fence) fence = boundary;
      else if (boundary[0] === fence[0] && boundary.length >= fence.length) fence = "";
      continue;
    }

    if (reporting && (fence || SCAM_RULES.quote.test(line))) continue;
    if (SCAM_RULES.caution.test(line)) {
      const [, ...following] = line.split(SCAM_RULES.cautionBoundary);
      retained.push(...following.filter((part) => !SCAM_RULES.caution.test(part)));
      continue;
    }

    retained.push(line);
  }

  return retained.join("\n");
}

/** @param {string} text @param {string} author */
export function detectScam(text, author) {
  const content = operativeText(text);
  const links = [...content.matchAll(SCAM_RULES.url)].map(([value]) => value.replace(SCAM_RULES.terminalPunctuation, ""));
  const external = links.filter((value) => !officialReleaseUrl(value));
  const findings = new Set();

  if (external.length && SCAM_RULES.official.test(content)) findings.add(SCAM_FINDINGS.distribution);
  if (author.toLowerCase() !== RELEASE_SOURCE.owner.toLowerCase() && SCAM_RULES.identity.test(content)) findings.add(SCAM_FINDINGS.identity);
  if (SCAM_RULES.request.test(content) && SCAM_RULES.confidential.test(content)) findings.add(SCAM_FINDINGS.confidential);
  if (external.some((value) => SCAM_RULES.executable.test(value)) && SCAM_RULES.acquisition.test(content) && SCAM_RULES.repair.test(content)) findings.add(SCAM_FINDINGS.executable);
  if (SCAM_RULES.remoteAccess.test(content)) findings.add(SCAM_FINDINGS.remoteAccess);
  if (SCAM_RULES.bypass.test(content)) findings.add(SCAM_FINDINGS.bypass);

  return [...findings];
}
