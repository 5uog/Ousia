/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { errorText } = require("../../messages/src/catalog.cjs");

function pointKey(x, y) {
  return `${x},${y}`;
}

function edgeKey(x1, y1, x2, y2) {
  return `${x1},${y1}>${x2},${y2}`;
}

function directionIndex(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 1 && dy === 0) return 0;
  if (dx === 0 && dy === 1) return 1;
  if (dx === -1 && dy === 0) return 2;
  if (dx === 0 && dy === -1) return 3;
  throw new Error(errorText("tooling.png_to_svg.nonorthogonal_edge", () => x1, () => y1, () => x2, () => y2));
}

function nextEdge(currentX, currentY, previousDirection, outgoing, remaining) {
  const candidates = (outgoing.get(pointKey(currentX, currentY)) || []).filter(([nextX, nextY]) => remaining.has(edgeKey(currentX, currentY, nextX, nextY)));
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];

  const turnPriority = new Map([
    [1, 0],
    [0, 1],
    [3, 2],
    [2, 3]
  ]);

  return candidates.map((point) => {
    const direction = directionIndex(currentX, currentY, point[0], point[1]);
    const turn = (direction - previousDirection + 4) % 4;
    return { point, rank: turnPriority.get(turn) ?? 4, direction };
  }).sort((left, right) => left.rank - right.rank || left.direction - right.direction)[0].point;
}

function removeCollinear(points) {
  if (points.length <= 3) return points;

  const result = [];

  for (let index = 0; index < points.length; index += 1) {
    const previous = points[(index - 1 + points.length) % points.length];
    const current = points[index];
    const next = points[(index + 1) % points.length];
    const sameX = previous[0] === current[0] && current[0] === next[0];
    const sameY = previous[1] === current[1] && current[1] === next[1];
    if (!sameX && !sameY) result.push(current);
  }

  return result;
}

export function alphaMask(image, alphaThreshold) {
  const mask = new Uint8Array(image.width * image.height);
  let occupied = 0;

  for (let index = 0; index < mask.length; index += 1) {
    if (image.pixels[index * 4 + 3] >= alphaThreshold) {
      mask[index] = 1;
      occupied += 1;
    }
  }

  if (occupied === 0) throw new Error(errorText("tooling.png_to_svg.alpha_threshold_empty", () => alphaThreshold));
  return mask;
}

export function representativeColor(image, mask, minimumDominantColorRatio) {
  const buckets = new Map();
  let occupied = 0;

  for (let index = 0; index < mask.length; index += 1) {
    if (!mask[index]) continue;

    occupied += 1;
    const offset = index * 4;
    const red = image.pixels[offset];
    const green = image.pixels[offset + 1];
    const blue = image.pixels[offset + 2];
    const alpha = image.pixels[offset + 3];
    const key = `${red >> 4},${green >> 4},${blue >> 4}`;
    const bucket = buckets.get(key) || { count: 0, weight: 0, red: 0, green: 0, blue: 0 };

    bucket.count += 1;
    bucket.weight += alpha;
    bucket.red += red * alpha;
    bucket.green += green * alpha;
    bucket.blue += blue * alpha;
    buckets.set(key, bucket);
  }

  const dominant = [...buckets.values()].sort((left, right) => right.count - left.count || right.weight - left.weight)[0];
  const ratio = dominant.count / occupied;
  if (ratio < minimumDominantColorRatio) {
    throw new Error(errorText("tooling.png_to_svg.insufficient_monochrome", () => ratio.toFixed(4), () => minimumDominantColorRatio.toFixed(4)));
  }

  const red = Math.round(dominant.red / dominant.weight);
  const green = Math.round(dominant.green / dominant.weight);
  const blue = Math.round(dominant.blue / dominant.weight);
  return `#${[red, green, blue].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

export function traceMask(mask, width, height) {
  const outgoing = new Map();
  const remaining = new Set();

  function filled(x, y) {
    return x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1;
  }

  function addEdge(x1, y1, x2, y2) {
    const key = edgeKey(x1, y1, x2, y2);
    remaining.add(key);
    const startKey = pointKey(x1, y1);
    const list = outgoing.get(startKey) || [];
    list.push([x2, y2]);
    outgoing.set(startKey, list);
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!filled(x, y)) continue;
      if (!filled(x, y - 1)) addEdge(x, y, x + 1, y);
      if (!filled(x + 1, y)) addEdge(x + 1, y, x + 1, y + 1);
      if (!filled(x, y + 1)) addEdge(x + 1, y + 1, x, y + 1);
      if (!filled(x - 1, y)) addEdge(x, y + 1, x, y);
    }
  }

  const loops = [];

  while (remaining.size > 0) {
    const startKey = [...remaining].sort((left, right) => {
      const [leftStart] = left.split(">");
      const [rightStart] = right.split(">");
      const [lx, ly] = leftStart.split(",").map(Number);
      const [rx, ry] = rightStart.split(",").map(Number);
      return ly - ry || lx - rx || left.localeCompare(right);
    })[0];

    const [startPart, nextPart] = startKey.split(">");
    const [startX, startY] = startPart.split(",").map(Number);
    let [nextX, nextY] = nextPart.split(",").map(Number);
    let currentX = startX;
    let currentY = startY;
    let direction = directionIndex(currentX, currentY, nextX, nextY);
    const points = [
      [startX, startY]
    ];

    while (true) {
      const currentEdgeKey = edgeKey(currentX, currentY, nextX, nextY);
      if (!remaining.delete(currentEdgeKey))
        throw new Error(errorText("tooling.png_to_svg.contour_edge_reused", () => currentEdgeKey));

      currentX = nextX;
      currentY = nextY;
      if (currentX === startX && currentY === startY) break;

      points.push([currentX, currentY]);

      const following = nextEdge(currentX, currentY, direction, outgoing, remaining);
      if (!following)
        throw new Error(errorText("tooling.png_to_svg.contour_open", () => currentX, () => currentY));

      const followingDirection = directionIndex(currentX, currentY, following[0], following[1]);
      [nextX, nextY] = following;
      direction = followingDirection;
    }

    const simplified = removeCollinear(points);
    if (simplified.length < 3) throw new Error(errorText("tooling.png_to_svg.contour_degenerate"));

    loops.push(simplified);
  }

  return loops;
}
