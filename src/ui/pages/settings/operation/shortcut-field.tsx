/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { canonicalShortcut, shortcutFromEvent } from "../../../../config/settings/operation/shortcut-key";
import { NAMED_KEYS, SHORTCUT_MODIFIERS, SHORTCUT_MODIFIER_FIELDS } from "../../../../config/settings/operation/shortcut-keys";
import type { ApplicationTiming } from "../../../../config/settings/definition";
import type { Message, ParameterlessMessageId } from "../../../../config/shared/messages/types";
import { SettingTiming } from "../../../components/settings/setting-timing";

type Props = {
  id: string;
  label: string;
  value: string | null;
  defaultValue: string | null;
  timing: ApplicationTiming;
  help: ParameterlessMessageId;
  busy: boolean;
  failure?: Message | undefined;
  conflicts: (value: string) => boolean;
  change: (value: string | null) => Promise<boolean>;
  text: (message: Message) => string
};

export function ShortcutField({ id, label, value, defaultValue, timing, help, busy, failure, conflicts, change, text }: Props) {
  const [draft, setDraft] = useState(value ?? "");
  const [capturing, setCapturing] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const empty = draft.trim() === "";
  const next = empty ? null : canonicalShortcut(draft);
  const invalid = !empty && next === null;
  const conflict = next !== null && conflicts(next);
  const details = invalid ? [text({ id: "ui.shortcuts.invalid" })] : conflict ? [text({ id: "ui.shortcuts.conflict" })] : failure ? [text(failure)] : [];

  async function commit(valueToSave: string | null) {
    const saved = await change(valueToSave);
    setDraft((saved ? valueToSave : value) ?? "");
  }

  function recordKeys() {
    setCapturing(true);
    input.current?.focus();
  }

  function capture(event: KeyboardEvent<HTMLInputElement>) {
    if (!capturing || event.nativeEvent.isComposing) return;

    const modified = SHORTCUT_MODIFIERS.some((modifier) => event[SHORTCUT_MODIFIER_FIELDS[modifier]]);
    if (event.key === NAMED_KEYS.Escape && !modified) {
      event.preventDefault();
      event.stopPropagation();

      setCapturing(false);
      return;
    }

    const key = shortcutFromEvent(event.nativeEvent);
    if (key === null || event.key === NAMED_KEYS.Tab && !event.ctrlKey && !event.altKey && !event.metaKey) return;

    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;

    setDraft(key);
    setCapturing(false);
  }

  function reset() {
    setDraft(defaultValue ?? "");
    setCapturing(false);

    if (value !== defaultValue) void commit(defaultValue);
  }

  return (<div className="field">
    <span className="contextual-help-anchor"><label htmlFor={id}>{label}</label><SettingTiming timing={timing} text={text} description={{ id: help }} details={details} /></span>
    <div className="field-action-row">
      <input ref={input} id={id} type="text" readOnly={capturing} autoComplete="off" spellCheck={false} value={draft} placeholder={text({ id: "ui.shortcuts.unassigned" })} disabled={busy} aria-invalid={invalid || conflict} onChange={(event) => setDraft(event.currentTarget.value)} onBlur={() => setCapturing(false)} onKeyDown={capture} />
      <button className="quiet-button" type="button" disabled={busy} aria-pressed={capturing} onClick={recordKeys}>{text({ id: "ui.shortcuts.capture" })}</button>
    </div>
    <div className="settings-paired-actions">
      <button className="quiet-button" type="button" disabled={busy || capturing || invalid || conflict || (next === value && !failure)} onClick={() => void commit(next)}>{text({ id: "ui.desktop.apply" })}</button>
      <button className="quiet-button" type="button" disabled={busy || (value === defaultValue && draft === (defaultValue ?? ""))} onClick={reset}>{text({ id: "ui.theme.visual.reset" })}</button>
    </div>
  </div>);
}
