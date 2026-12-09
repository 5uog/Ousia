/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

type Version = {
  core: readonly bigint[];
  rc: readonly bigint[]
};

export function parseVersion(value: string, pattern: RegExp): Version | null {
  const match = pattern.exec(value);
  if (!match) return null;

  return { core: match.slice(1, 4).map(BigInt), rc: match.slice(4).filter((part): part is string => part !== undefined).map(BigInt) };
}

export function compareVersions(left: string, right: string, pattern: RegExp): number | null {
  const a = parseVersion(left, pattern);
  const b = parseVersion(right, pattern);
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
