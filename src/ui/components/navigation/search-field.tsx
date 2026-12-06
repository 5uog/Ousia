/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { KeyboardEventHandler } from "react";
import { iconUrl } from "../../../config/ui/assets";

type Props = {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
  controls?: string;
  compact?: boolean;
};

export function SearchField({ id, label, value, onChange, onKeyDown, controls, compact }: Props) {
  return (<label className={`global-search-box${compact ? " compact-search-field" : ""}`}>
    <input id={id} type="search" placeholder={label} aria-label={label} aria-controls={controls} autoComplete="off" spellCheck={false} value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={onKeyDown} />
    <img className="global-search-icon" src={iconUrl("search")} alt="" aria-hidden="true" />
  </label>);
}
