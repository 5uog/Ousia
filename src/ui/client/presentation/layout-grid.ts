/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEBUG_GRID } from "../../../config/ui/debug";

type Bounds = Readonly<{
  left: number;
  top: number;
  right: number;
  bottom: number
}>;
type Tracks = Readonly<{
  edges: readonly number[];
  start: number;
  end: number
}>;

function pixels(value: string): number {
  return Number.parseFloat(value) || 0;
}

function trackSizes(value: string): number[] {
  const tokens = value.replace(/\[[^\]]*\]/gu, "").trim().split(/\s+/u);
  if (!tokens.every((token) => /^(?:\d+(?:\.\d+)?|\.\d+)px$/u.test(token))) return [];
  return tokens.map(pixels);
}

function tracks(value: string, gapValue: string, alignment: string, start: number, extent: number): Tracks | undefined {
  const sizes = trackSizes(value);
  if (sizes.length === 0) return undefined;

  let gap = gapValue.endsWith("%") ? pixels(gapValue) * extent / 100 : pixels(gapValue);
  const used = sizes.reduce((total, size) => total + size, 0) + gap * (sizes.length - 1);
  const remaining = extent - used;
  const distributed = Math.max(0, remaining);
  let offset = 0;

  switch (alignment.replace(/^(?:safe |unsafe )/u, "")) {
    case "end":
    case "right":
    case "flex-end":
      offset = alignment.startsWith("safe ") ? distributed : remaining;
      break;
    case "center":
      offset = (alignment.startsWith("safe ") ? distributed : remaining) / 2;
      break;
    case "space-between":
      if (sizes.length > 1) gap += distributed / (sizes.length - 1);
      break;
    case "space-around":
      gap += distributed / sizes.length;
      offset = distributed / sizes.length / 2;
      break;
    case "space-evenly":
      offset = distributed / (sizes.length + 1);
      gap += offset;
      break;
  }

  let cursor = start + offset;
  const edges: number[] = [];

  for (const size of sizes) {
    edges.push(cursor, cursor + size);
    cursor += size + gap;
  }

  return { edges, start: start + offset, end: cursor - gap };
}

function clientBounds(element: HTMLElement): Bounds {
  const rect = element.getBoundingClientRect();
  const left = rect.left + element.clientLeft;
  const top = rect.top + element.clientTop;
  return { left, top, right: left + element.clientWidth, bottom: top + element.clientHeight };
}

function clippingBounds(element: HTMLElement, viewport: Bounds): Bounds {
  let { left, top, right, bottom } = viewport;

  for (let parent: HTMLElement | null = element; parent; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    const bounds = clientBounds(parent);
    if (style.overflowX !== "visible") {
      left = Math.max(left, bounds.left);
      right = Math.min(right, bounds.right);
    }
    if (style.overflowY !== "visible") {
      top = Math.max(top, bounds.top);
      bottom = Math.min(bottom, bounds.bottom);
    }
  }
  return { left, top, right, bottom };
}

function drawGrid(context: CanvasRenderingContext2D, element: HTMLElement, style: CSSStyleDeclaration, viewport: Bounds) {
  const bounds = clientBounds(element);
  const left = bounds.left + pixels(style.paddingLeft) - element.scrollLeft;
  const top = bounds.top + pixels(style.paddingTop) - element.scrollTop;
  const width = element.clientWidth - pixels(style.paddingLeft) - pixels(style.paddingRight);
  const height = element.clientHeight - pixels(style.paddingTop) - pixels(style.paddingBottom);
  if (width <= 0 || height <= 0) return;

  const columns = tracks(style.gridTemplateColumns, style.columnGap, style.justifyContent, left, width);
  const rows = tracks(style.gridTemplateRows, style.rowGap, style.alignContent, top, height);
  const hasColumns = columns && columns.edges.length > 2;
  const hasRows = rows && rows.edges.length > 2;

  if (!hasColumns && !hasRows) return;

  const clip = clippingBounds(element, viewport);
  if (clip.right <= clip.left || clip.bottom <= clip.top) return;

  context.save();
  context.beginPath();
  context.rect(clip.left, clip.top, clip.right - clip.left, clip.bottom - clip.top);
  context.clip();
  context.beginPath();

  for (const x of new Set(hasColumns ? columns.edges : [])) {
    context.moveTo(x, rows?.start ?? top);
    context.lineTo(x, rows?.end ?? top + height);
  }

  for (const y of new Set(hasRows ? rows.edges : [])) {
    context.moveTo(columns?.start ?? left, y);
    context.lineTo(columns?.end ?? left + width, y);
  }

  context.stroke();
  context.restore();
}

export function attachLayoutGrid(canvas: HTMLCanvasElement): (() => void) | undefined {
  const context = canvas.getContext("2d");
  if (!context) return undefined;

  let frame: number | undefined;
  const observed = new Set<HTMLElement>();
  const resize = new ResizeObserver(schedule);
  const mutations = new MutationObserver(schedule);

  function draw() {
    frame = undefined;
    if (!context) return;

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = window.devicePixelRatio;
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);

    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const overlayStyle = getComputedStyle(canvas);
    context.strokeStyle = overlayStyle.color;
    context.lineWidth = pixels(overlayStyle.getPropertyValue(DEBUG_GRID.lineWidth));
    const viewport = { left: 0, top: 0, right: width, bottom: height };
    const current = new Set<HTMLElement>();

    for (const element of document.body.querySelectorAll<HTMLElement>("*")) {
      if (!(element instanceof HTMLElement) || element === canvas || !element.getClientRects().length) continue;
      const style = getComputedStyle(element);
      if ((style.display !== "grid" && style.display !== "inline-grid") || style.visibility !== "visible") continue;

      current.add(element);
      if (!observed.has(element)) resize.observe(element);
      drawGrid(context, element, style, viewport);
    }

    for (const element of observed) if (!current.has(element)) resize.unobserve(element);
    observed.clear();
    for (const element of current) observed.add(element);
  }

  function schedule() {
    if (frame === undefined) frame = requestAnimationFrame(draw);
  }

  mutations.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["class", "style", "hidden", "open", "data-theme", "data-active-tab", "lang"]
  });
  window.addEventListener("resize", schedule);
  window.addEventListener("scroll", schedule, true);
  document.fonts.addEventListener("loadingdone", schedule);
  schedule();

  return () => {
    if (frame !== undefined) cancelAnimationFrame(frame);

    resize.disconnect();
    mutations.disconnect();
    window.removeEventListener("resize", schedule);
    window.removeEventListener("scroll", schedule, true);
    document.fonts.removeEventListener("loadingdone", schedule);
  };
}
