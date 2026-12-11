/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PAGE_SEARCH_PREFERENCES } from "../../../../config/ui/navigation/search-interaction";
import type { Page } from "../../../../config/ui/navigation/navigation";
import { SEARCH_MATCHING } from "../../../../config/ui/navigation/search-matching";
import type { SearchMode, SearchPreferences } from "../../../../config/settings/operation/search";
import type { SearchCandidate } from "./candidates";

export function normalizeSearch(value: string): string {
  return Array.from(value.normalize(SEARCH_MATCHING.normalization).trim().toLowerCase(), (character) => {
    const code = character.codePointAt(0)!;
    return code >= SEARCH_MATCHING.katakanaStart && code <= SEARCH_MATCHING.katakanaEnd ? String.fromCodePoint(code - SEARCH_MATCHING.kanaOffset) : character;
  }).join("");
}

// The initial zero row admits any prefix of the candidate. The final row admits any suffix.
function substringDistance(query: string, term: string): number {
  const source = Array.from(query);
  const destination = Array.from(term);

  let previous = destination.map(() => 0);
  let beforePrevious: number[] | null = null;
  previous.unshift(0);

  for (const [index, character] of source.entries()) {
    const current = [(index + 1) * SEARCH_MATCHING.editCost];
    for (const [column, candidate] of destination.entries()) {
      let distance = Math.min(previous[column + 1]! + SEARCH_MATCHING.editCost, current[column]! + SEARCH_MATCHING.editCost, previous[column]! + (character === candidate ? 0 : SEARCH_MATCHING.editCost));
      if (beforePrevious && column > 0 && character === destination[column - 1] && source[index - 1] === candidate) distance = Math.min(distance, beforePrevious[column - 1]! + SEARCH_MATCHING.editCost);
      current.push(distance);
    }

    beforePrevious = previous;
    previous = current;
  }

  return previous.reduce((minimum, distance) => Math.min(minimum, distance), source.length * SEARCH_MATCHING.editCost);
}

function searchScore(query: string, term: string, mode: SearchMode): number | null {
  if (query === term) return SEARCH_MATCHING.exactRank;
  if (mode === "exact") return null;
  if (term.includes(query)) return SEARCH_MATCHING.substringRank;
  if (mode !== "fuzzy") return null;

  const length = Array.from(query).length;
  if (length < SEARCH_MATCHING.minimumFuzzyLength) return null;

  const distance = substringDistance(query, term);
  const budget = Math.max(SEARCH_MATCHING.minimumEditBudget, Math.floor(length * SEARCH_MATCHING.editLengthRatio));
  return distance <= budget ? SEARCH_MATCHING.substringRank + distance : null;
}

export function matchingCandidates(candidates: readonly SearchCandidate[], rawQuery: string, preferences: SearchPreferences): SearchCandidate[] {
  const query = normalizeSearch(rawQuery);
  if (!query) return [];

  return candidates.flatMap((candidate, index) => {
    if (!preferences.scopes.includes(candidate.scope)) return [];

    const scores = candidate.terms.map((term) => searchScore(query, normalizeSearch(term), preferences.mode)).filter((score): score is number => score !== null);
    if (!scores.length) return [];

    return [
      { candidate, index, score: Math.min(...scores) }
    ];
  }).sort((left, right) => (preferences.mode === "fuzzy" ? left.score - right.score : 0) || left.index - right.index).map(({ candidate }) => candidate);
}

export function matchingPageCandidates(candidates: readonly SearchCandidate[], page: Page, query: string): SearchCandidate[] {
  return matchingCandidates(candidates.filter((candidate) => candidate.page === page), query, PAGE_SEARCH_PREFERENCES);
}
