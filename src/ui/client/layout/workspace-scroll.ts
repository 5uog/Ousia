/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { WORKSPACE_SCROLL_PROJECTION } from "../../../config/ui/layout/shell";
import { geometry } from "./measurement-coordinator";
import type { GeometryRead } from "./measurement-coordinator";
import { projectPixelLength, projectStyleProperty } from "./dom-projection";

export function observeWorkspaceScroll(root: HTMLElement): (() => void) | undefined {
  const source = root.querySelector<HTMLElement>(WORKSPACE_SCROLL_PROJECTION.source);
  const scrollbars = root.querySelector<HTMLElement>(WORKSPACE_SCROLL_PROJECTION.scrollbars);

  if (!source || !scrollbars) return;

  let sourceLeft = source.scrollLeft;
  let sourceTop = source.scrollTop;
  let projectedLeft = scrollbars.scrollLeft;
  let projectedTop = scrollbars.scrollTop;

  const projectPosition = () => {
    sourceLeft = source.scrollLeft;
    sourceTop = source.scrollTop;

    if (scrollbars.scrollLeft !== sourceLeft) scrollbars.scrollLeft = sourceLeft;
    if (scrollbars.scrollTop !== sourceTop) scrollbars.scrollTop = sourceTop;

    projectedLeft = scrollbars.scrollLeft;
    projectedTop = scrollbars.scrollTop;
  };

  const onSourceScroll = () => {
    if (source.scrollLeft !== sourceLeft || source.scrollTop !== sourceTop) projectPosition();
  };

  const applyPosition = () => {
    if (scrollbars.scrollLeft === projectedLeft && scrollbars.scrollTop === projectedTop) return;

    source.scrollLeft = scrollbars.scrollLeft;
    source.scrollTop = scrollbars.scrollTop;
    projectPosition();
  };

  const read: GeometryRead = (measurements) => {
    const style = measurements.style(source);
    const inlineRange = source.scrollWidth - source.clientWidth;
    const blockRange = source.scrollHeight - source.clientHeight;
    const inlineGutter = source.offsetWidth - source.clientWidth - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);

    const proxyStyle = measurements.style(scrollbars);
    const scrollbarSize = parseFloat(proxyStyle.getPropertyValue(WORKSPACE_SCROLL_PROJECTION.scrollbarSize));
    const inlineSize = Math.max(inlineGutter, blockRange > 0 || style.overflowY === "scroll" ? scrollbarSize : 0);
    const blockSize = inlineRange > 0 || style.overflowX === "scroll" ? scrollbarSize : 0;
    const proxyBorder = parseFloat(proxyStyle.borderRightWidth);

    return () => {
      if (source.style.getPropertyValue(WORKSPACE_SCROLL_PROJECTION.blockSize) !== `${blockSize}px`) {
        projectPixelLength(source.style, WORKSPACE_SCROLL_PROJECTION.blockSize, blockSize);
        return read;
      }

      projectPixelLength(scrollbars.style, WORKSPACE_SCROLL_PROJECTION.inlineRange, inlineRange);
      projectPixelLength(scrollbars.style, WORKSPACE_SCROLL_PROJECTION.blockRange, blockRange);
      projectPixelLength(scrollbars.style, WORKSPACE_SCROLL_PROJECTION.inlineSize, inlineSize + proxyBorder);
      projectPixelLength(scrollbars.style, WORKSPACE_SCROLL_PROJECTION.blockSize, blockSize);
      projectPosition();
    };
  };

  const observation = geometry.register(read, { resize: true, frame: true });
  observation.observe(source);
  observation.observe(scrollbars);

  const children = new Set<Element>();
  const refreshChildren = () => {
    const current = new Set(Array.from(source.children));
    for (const child of children) {
      if (current.has(child)) continue;

      observation.unobserve(child);
      children.delete(child);
    }

    for (const child of current) {
      if (children.has(child)) continue;

      observation.observe(child);
      children.add(child);
    }
  };

  const mutations = new MutationObserver((records) => {
    if (records.some((record) => record.target === source && record.type === "childList")) refreshChildren();
    observation.request();
  });

  mutations.observe(source, { subtree: true, childList: true, characterData: true, attributes: true });
  refreshChildren();

  source.addEventListener("scroll", onSourceScroll);
  scrollbars.addEventListener("scroll", applyPosition);
  observation.run();

  return () => {
    mutations.disconnect();
    observation.disconnect();
    source.removeEventListener("scroll", onSourceScroll);
    scrollbars.removeEventListener("scroll", applyPosition);

    projectStyleProperty(source.style, WORKSPACE_SCROLL_PROJECTION.blockSize, null);
    for (const property of [WORKSPACE_SCROLL_PROJECTION.inlineRange, WORKSPACE_SCROLL_PROJECTION.blockRange, WORKSPACE_SCROLL_PROJECTION.inlineSize, WORKSPACE_SCROLL_PROJECTION.blockSize]) projectStyleProperty(scrollbars.style, property, null);
  };
}
