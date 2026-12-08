/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { NAVIGATION_SELECTION } from "../../../../config/ui/navigation/navigation";
import { geometry } from "../../layout/measurement-coordinator";
import { projectAttribute, projectPixelLength } from "../../layout/dom-projection";

export function observeNavigationSelection(section: HTMLElement): () => void {
  let selected: Element | null = null;
  const targets = new Set<Element>();
  const observation = geometry.register((measurements) => {
    if (!selected) return () => projectAttribute(section, NAVIGATION_SELECTION.attribute, null);

    const bounds = measurements.rect(selected);
    const offset = bounds.top - measurements.rect(section).top;
    const height = bounds.height;
    return () => {
      projectPixelLength(section.style, NAVIGATION_SELECTION.offset, offset);
      projectPixelLength(section.style, NAVIGATION_SELECTION.height, height);
      projectAttribute(section, NAVIGATION_SELECTION.attribute, "");
    };
  });

  function updateTargets() {
    selected = section.querySelector(NAVIGATION_SELECTION.selector);
    const next = new Set<Element>([section, ...section.children]);
    if (selected) next.add(selected);

    for (const target of targets) if (!next.has(target)) observation.unobserve(target);
    for (const target of next) if (!targets.has(target)) observation.observe(target);
    targets.clear();

    for (const target of next) targets.add(target);

    observation.run();
  }

  const mutations = new MutationObserver(updateTargets);
  mutations.observe(section, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["aria-current", "class"]
  });
  updateTargets();

  return () => {
    mutations.disconnect();
    observation.disconnect();
    targets.clear();
    selected = null;
  };
}
