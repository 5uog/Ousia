/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { WORKSPACE_SCROLL_PROJECTION } from "../../../../config/ui/layout/shell";
import { settingsCategoryTarget } from "../../../../config/ui/navigation/navigation";
import { SETTINGS_CATEGORIES, DEFAULT_SETTINGS_CATEGORY } from "../../../../config/ui/navigation/settings-categories";
import type { SettingsCategory } from "../../../../config/ui/navigation/settings-categories";
import { geometry } from "../../layout/measurement-coordinator";

export function observeSettingsAnchor(root: HTMLElement, select: (category: SettingsCategory) => void): (() => void) | undefined {
  const workspace = root.querySelector<HTMLElement>(WORKSPACE_SCROLL_PROJECTION.source);
  if (!workspace) return;

  const anchors = SETTINGS_CATEGORIES.flatMap(({ id }) => {
    const heading = root.ownerDocument.getElementById(settingsCategoryTarget(id));
    return heading && workspace.contains(heading) ? [
      { id, heading }
    ] : [];
  });
  if (anchors.length !== SETTINGS_CATEGORIES.length) return;

  let selected: SettingsCategory | undefined;
  const observation = geometry.register((measurements) => {
    const bounds = measurements.rect(workspace);
    const padding = Number.parseFloat(measurements.style(workspace).scrollPaddingTop) || 0;
    const line = bounds.top + workspace.clientTop + padding;
    let category = DEFAULT_SETTINGS_CATEGORY;

    for (const { id, heading } of anchors) {
      if (Math.round(measurements.rect(heading).top - line) > 0) break;

      category = id;
    }
    if (category === selected) return;

    return () => {
      selected = category;
      select(category);
    };
  }, { resize: true, scroll: true, frame: true });

  observation.observe(workspace);
  for (const { heading } of anchors) {
    observation.observe(heading);
    if (heading.parentElement) observation.observe(heading.parentElement);
  }
  observation.run();

  return () => observation.disconnect();
}
