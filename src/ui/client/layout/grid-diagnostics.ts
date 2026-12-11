/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PERCENT_FACTOR } from "../../../config/shared/units";

import { DEBUG_GRID } from "../../../config/ui/layout/grid-diagnostics";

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

  let gap = gapValue.endsWith("%") ? pixels(gapValue) * extent / PERCENT_FACTOR : pixels(gapValue);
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

function emptyBounds(bounds: Bounds): boolean {
  return bounds.right <= bounds.left || bounds.bottom <= bounds.top;
}

function clientBounds(element: HTMLElement): Bounds {
  const rect = element.getBoundingClientRect();
  const left = rect.left + element.clientLeft;
  const top = rect.top + element.clientTop;
  return { left, top, right: left + element.clientWidth, bottom: top + element.clientHeight };
}

function createGridGeometry(viewport: Bounds) {
  const bounds = new Map<HTMLElement, Bounds>();
  const clips = new Map<HTMLElement, Bounds>();
  const styles = new Map<HTMLElement, CSSStyleDeclaration>();

  function style(element: HTMLElement): CSSStyleDeclaration {
    let cached = styles.get(element);
    if (!cached) {
      cached = getComputedStyle(element);
      styles.set(element, cached);
    }
    return cached;
  }

  function client(element: HTMLElement): Bounds {
    const cached = bounds.get(element);
    if (cached) return cached;

    const measured = clientBounds(element);
    bounds.set(element, measured);
    return measured;
  }

  function clipping(element: HTMLElement): Bounds {
    const cached = clips.get(element);
    if (cached) return cached;

    const parent = element.parentElement;
    const inherited = parent ? clipping(parent) : viewport;
    if (emptyBounds(inherited)) {
      clips.set(element, inherited);
      return inherited;
    }

    const computed = style(element);
    if (computed.overflowX === "visible" && computed.overflowY === "visible") {
      clips.set(element, inherited);
      return inherited;
    }

    const own = client(element);
    const clip = { left: computed.overflowX === "visible" ? inherited.left : Math.max(inherited.left, own.left), right: computed.overflowX === "visible" ? inherited.right : Math.min(inherited.right, own.right), top: computed.overflowY === "visible" ? inherited.top : Math.max(inherited.top, own.top), bottom: computed.overflowY === "visible" ? inherited.bottom : Math.min(inherited.bottom, own.bottom) };

    clips.set(element, clip);
    return clip;
  }

  return { client, clipping, style };
}

type GridLine = Readonly<{
  x1: number;
  y1: number;
  x2: number;
  y2: number
}>;
type GridDrawing = Readonly<{
  clip: Bounds;
  lines: readonly GridLine[]
}>;

function measureGrid(element: HTMLElement, style: CSSStyleDeclaration, geometry: ReturnType<typeof createGridGeometry>): GridDrawing | undefined {
  const clip = geometry.clipping(element);
  if (emptyBounds(clip)) return;

  const bounds = geometry.client(element);
  const left = bounds.left + pixels(style.paddingLeft) - element.scrollLeft;
  const top = bounds.top + pixels(style.paddingTop) - element.scrollTop;
  const width = element.clientWidth - pixels(style.paddingLeft) - pixels(style.paddingRight);
  const height = element.clientHeight - pixels(style.paddingTop) - pixels(style.paddingBottom);

  if (width <= 0 || height <= 0) return;

  const columns = tracks(style.gridTemplateColumns, style.columnGap, style.justifyContent, left, width);
  const rows = tracks(style.gridTemplateRows, style.rowGap, style.alignContent, top, height);
  const hasColumns = columns && columns.edges.length > DEBUG_GRID.minimumInteriorEdges;
  const hasRows = rows && rows.edges.length > DEBUG_GRID.minimumInteriorEdges;

  if (!hasColumns && !hasRows) return;

  const lines: GridLine[] = [];
  for (const x of new Set(hasColumns ? columns.edges : [])) lines.push({ x1: x, y1: rows?.start ?? top, x2: x, y2: rows?.end ?? top + height });
  for (const y of new Set(hasRows ? rows.edges : [])) lines.push({ x1: columns?.start ?? left, y1: y, x2: columns?.end ?? left + width, y2: y });
  return { clip, lines };
}

function drawGrid(context: CanvasRenderingContext2D, { clip, lines }: GridDrawing) {
  context.save();
  context.beginPath();
  context.rect(clip.left, clip.top, clip.right - clip.left, clip.bottom - clip.top);
  context.clip();

  context.beginPath();

  for (const line of lines) {
    context.moveTo(line.x1, line.y1);
    context.lineTo(line.x2, line.y2);
  }

  context.stroke();
  context.restore();
}

export function attachLayoutGrid(canvas: HTMLCanvasElement): (() => void) | undefined {
  const context = canvas.getContext("2d");
  if (!context) return undefined;

  let frame: number | undefined;
  const candidates = new Set<HTMLElement>();
  const observed = new Set<HTMLElement>();
  const resize = new ResizeObserver(schedule);

  function register(node: Node) {
    if (!(node instanceof Element) || !document.body.contains(node)) return;

    if (node instanceof HTMLElement && node !== canvas) candidates.add(node);
    for (const element of node.querySelectorAll("*")) {
      if (element instanceof HTMLElement && element !== canvas) candidates.add(element);
    }
  }

  function unregister(node: Node) {
    if (!(node instanceof Element)) return;

    const removed = [node, ...node.querySelectorAll("*")];
    for (const element of removed) {
      if (!(element instanceof HTMLElement) || document.body.contains(element)) continue;

      candidates.delete(element);
      if (observed.delete(element)) resize.unobserve(element);
    }
  }

  const mutations = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type !== "childList") continue;

      for (const node of record.removedNodes) unregister(node);
      for (const node of record.addedNodes) register(node);
    }
    schedule();
  });
  for (const child of document.body.children) register(child);

  function draw() {
    frame = undefined;
    if (!context) return;

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = window.devicePixelRatio;
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);

    const overlayStyle = getComputedStyle(canvas);
    const strokeStyle = overlayStyle.color;
    const lineWidth = pixels(overlayStyle.getPropertyValue(DEBUG_GRID.lineWidth));
    const geometry = createGridGeometry({ left: 0, top: 0, right: width, bottom: height });
    const current = new Set<HTMLElement>();
    const drawings: GridDrawing[] = [];

    for (const element of candidates) {
      if (!document.body.contains(element) || !element.getClientRects().length) continue;
      const style = geometry.style(element);
      if ((style.display !== "grid" && style.display !== "inline-grid") || style.visibility !== "visible") continue;

      current.add(element);
      if (!observed.has(element)) {
        resize.observe(element);
        observed.add(element);
      }

      const drawing = measureGrid(element, style, geometry);
      if (drawing) drawings.push(drawing);
    }

    for (const element of observed) {
      if (current.has(element)) continue;

      resize.unobserve(element);
      observed.delete(element);
    }

    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    context.strokeStyle = strokeStyle;
    context.lineWidth = lineWidth;
    for (const drawing of drawings) drawGrid(context, drawing);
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

    candidates.clear();
    observed.clear();

    window.removeEventListener("resize", schedule);
    window.removeEventListener("scroll", schedule, true);
    document.fonts.removeEventListener("loadingdone", schedule);
  };
}
