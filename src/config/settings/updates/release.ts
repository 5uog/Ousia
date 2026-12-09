/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import distribution from "../../app/data/distribution/distribution.json";
import source from "../../app/data/distribution/release-source.json";
import trust from "../../app/data/distribution/update-public-key.json";
import manifest from "../../../../package.json";
import { SHA256_PATTERN, STORAGE_DIGEST } from "../../storage/contract";
import { isNonnegativeInteger, isRecord } from "../../shared/validation";

export const REDIRECT_STATUSES = [301, 302, 303, 307, 308] as const;
export const RELEASE_SOURCE = Object.freeze({ ...source, signaturePublicKey: trust.publicKey });
export const RELEASE_API = `${source.apiOrigin}/repos/${source.owner}/${source.repo}/releases`;
export const RELEASE_WEB = `${source.webOrigin}/${source.owner}/${source.repo}/releases`;
export const RELEASE_TAG_PREFIX = source.tagPrefix;
export const UPDATE_DOWNLOAD_PREFIX = `${manifest.productName}${source.downloadDirectorySuffix}`;
export const UPDATE_DOWNLOAD_DIRECTORY_PATTERN = new RegExp(`^${escapeRegExp(UPDATE_DOWNLOAD_PREFIX)}[A-Za-z0-9]{${source.temporaryNameLength}}$`, "u");
const VERSION_PATTERN = new RegExp(source.versionPattern, "u");
const DIGEST_PREFIX = `${STORAGE_DIGEST.algorithm}:`;
export const UPDATE_CHANNELS = ["stable", "rc", "all"] as const;
export type UpdateChannel = (typeof UPDATE_CHANNELS)[number];
export type ReleaseFile = Readonly<{
  name: string;
  url: string;
  digest: string | null;
  size: number
}>;
export type ReleaseAsset = ReleaseFile & Readonly<{
  signature?: ReleaseFile
}>;
export type ReleaseCandidate = Readonly<{
  version: string;
  url: string;
  assets: readonly ReleaseAsset[]
}>;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

export function legacyArtifact(filename: string): {
  name: string;
  version: string
} | null {
  const complete = filename.endsWith(source.partialSuffix) ? filename.slice(0, -source.partialSuffix.length) : filename;
  const name = complete.endsWith(source.signatureSuffix) ? complete.slice(0, -source.signatureSuffix.length) : complete;

  const version = new RegExp(`^${escapeRegExp(manifest.productName)}-(${source.versionPattern.slice(1, -1)})-`, "u").exec(name)?.[1];
  return version && isReleaseVersion(version) ? { name, version } : null;
}

type Version = {
  core: readonly bigint[];
  rc: readonly bigint[]
};

function parseVersion(value: string): Version | null {
  const match = VERSION_PATTERN.exec(value);
  if (!match) return null;

  return { core: match.slice(1, 4).map(BigInt), rc: match.slice(4).filter((part): part is string => part !== undefined).map(BigInt) };
}

export function compareProductVersions(left: string, right: string): number | null {
  const a = parseVersion(left);
  const b = parseVersion(right);
  if (!a || !b) return null;

  for (const [index, value] of a.core.entries()) {
    const other = b.core[index]!;
    if (value !== other) return value > other ? 1 : -1;
  }
  if (!a.rc.length || !b.rc.length) return Number(!a.rc.length) - Number(!b.rc.length);

  for (const [index, value] of a.rc.entries()) {
    const other = b.rc[index];
    if (other === undefined) return 1;
    if (value !== other) return value > other ? 1 : -1;
  }
  return a.rc.length - b.rc.length;
}

export function releaseChannel(version: string): Exclude<UpdateChannel, "all"> {
  return parseVersion(version)?.rc.length ? "rc" : "stable";
}

export function acceptsReleaseChannel(channel: UpdateChannel, version: string): boolean {
  return channel === "all" || channel === releaseChannel(version);
}

export function isReleaseVersion(value: unknown): value is string {
  return typeof value === "string" && parseVersion(value) !== null;
}

export function releaseNotesPath(version: string): string {
  return `${RELEASE_SOURCE.notesDirectory}/${RELEASE_TAG_PREFIX}${version}${RELEASE_SOURCE.notesExtension}`;
}

export function releaseNotesDocument(source: string): {
  title: string;
  body: string
} {
  const end = source.indexOf("\n");
  const heading = end === -1 ? source : source.slice(0, end);
  return { title: heading.slice(2).trimEnd(), body: end === -1 ? "" : source.slice(end + 1) };
}

export function releaseTagUrl(version: string): string {
  return `${RELEASE_WEB}/tag/${RELEASE_TAG_PREFIX}${version}`;
}

export function releaseAssetUrl(version: string, name: string): string {
  return `${RELEASE_WEB}/download/${RELEASE_TAG_PREFIX}${version}/${name}`;
}

export function isDistributionSupported(platform: string, arch: string): boolean {
  const spec = Object.entries(distribution).find(([key]) => key === platform)?.[1];
  return Boolean(spec && Object.hasOwn(spec.rustTargets, arch));
}

export function artifactNames(platform: string, arch: string, version: string): string[] {
  const spec = Object.entries(distribution).find(([key]) => key === platform)?.[1];
  if (!spec || !Object.hasOwn(spec.rustTargets, arch)) return [];

  return spec.targets.map(({ extension }) => source.artifactNameTemplate.replace("${productName}", manifest.productName).replace("${version}", version).replace("${label}", spec.label).replace("${arch}", arch).replace("${ext}", extension));
}

export function selectRelease(releases: readonly unknown[], current: string, channel: UpdateChannel, platform: string, arch: string): ReleaseCandidate | null {
  let selected: ReleaseCandidate | null = null;
  for (const release of releases) {
    if (!isRecord(release) || release.draft !== false || typeof release.prerelease !== "boolean" || typeof release.tag_name !== "string" || !release.tag_name.startsWith(RELEASE_TAG_PREFIX) || !Array.isArray(release.assets)) continue;

    const version = release.tag_name.slice(RELEASE_TAG_PREFIX.length);
    const parsed = parseVersion(version);

    if (!parsed || release.prerelease !== Boolean(parsed.rc.length) || !acceptsReleaseChannel(channel, version) || (compareProductVersions(version, current) ?? 0) <= 0) continue;
    if (selected && (compareProductVersions(version, selected.version) ?? 0) <= 0) continue;

    const names = artifactNames(platform, arch, version);
    const listed: unknown[] = release.assets;

    function findAsset(name: string): ReleaseFile | null {
      const matching = listed.filter((asset) => isRecord(asset) && asset.name === name);
      const asset = matching[0];
      if (matching.length !== 1 || !isRecord(asset) || asset.state !== "uploaded" || !isNonnegativeInteger(asset.size) || asset.size === 0) return null;

      const url = releaseAssetUrl(version, name);
      if (asset.browser_download_url !== url) return null;

      const digest = typeof asset.digest === "string" && asset.digest.startsWith(DIGEST_PREFIX) && SHA256_PATTERN.test(asset.digest.slice(DIGEST_PREFIX.length)) ? asset.digest.slice(DIGEST_PREFIX.length) : null;
      return { name, url, digest, size: asset.size };
    }

    const assets = names.flatMap((name): ReleaseAsset[] => {
      const asset = findAsset(name);
      if (!asset) return [];

      const signature = findAsset(`${name}${RELEASE_SOURCE.signatureSuffix}`);
      return [signature?.digest && signature.size <= RELEASE_SOURCE.signatureMaxBytes ? { ...asset, signature } : asset];
    });
    if (assets.length) selected = { version, url: releaseTagUrl(version), assets };
  }
  return selected;
}

function sameReleaseFile(left: ReleaseFile | undefined, right: ReleaseFile | undefined): boolean {
  return left === right || (left !== undefined && right !== undefined && left.name === right.name && left.url === right.url && left.digest === right.digest && left.size === right.size);
}

export function sameReleaseCandidate(left: ReleaseCandidate | null, right: ReleaseCandidate | null): boolean {
  return left === right || (left !== null && right !== null && left.version === right.version && left.url === right.url && left.assets.length === right.assets.length && left.assets.every((asset, index) => {
    const other = right.assets[index]!;
    return sameReleaseFile(asset, other) && sameReleaseFile(asset.signature, other.signature);
  }));
}
