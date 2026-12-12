#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

select_language() {
  local count=0
  if [[ -f "$OUSIA_TEST_LOG" ]]; then
    count=$(grep -c '^selection$' "$OUSIA_TEST_LOG")
  fi

  case "$count" in
    0) printf '%s' "$OUSIA_TEST_FIRST_LANGUAGE" ;;
    1) printf '%s' "$OUSIA_TEST_SECOND_LANGUAGE" ;;
    *) return 1 ;;
  esac
  printf '%s\n' selection >> "$OUSIA_TEST_LOG"
}

case "${0##*/}" in
  zenity)
    if [[ "$1" == --list ]]; then
      select_language
      exit $?
    fi
    [[ "$1" == --text-info ]] || exit 2

    printf '%s\n' "$@" >> "$OUSIA_TEST_LOG"
    for argument in "$@"; do
      if [[ "$argument" == --filename=* ]]; then
        [[ "$argument" == "--filename=$OUSIA_TEST_ACCEPT_DOCUMENT" ]]
        exit $?
      fi
    done
    exit 2
    ;;
  kdialog)
    if [[ "$1" == --menu ]]; then
      select_language
      exit $?
    fi
    [[ "$1" == --title ]] || exit 2

    printf '%s\n' "$@" >> "$OUSIA_TEST_LOG"
    if [[ "$3" == --textbox ]]; then
      [[ -f "$4" ]]
    elif [[ "$3" == --yes-label && "$5" == --no-label && "$7" == --yesno ]]; then
      grep -Fxq -- "$OUSIA_TEST_ACCEPT_DOCUMENT" "$OUSIA_TEST_LOG"
    else
      exit 2
    fi
    ;;
  Xdialog)
    if [[ "$1" == --stdout && "$2" == --menubox ]]; then
      select_language
      exit $?
    fi

    [[ "$XDIALOG_HIGH_DIALOG_COMPAT" == 0 && "$1" == --title && "$3" == --ok-label && "$5" == --cancel-label && "$7" == --textbox && "$#" == 10 ]] || exit 2
    printf '%s\n' "$@" >> "$OUSIA_TEST_LOG"
    [[ "$8" == "$OUSIA_TEST_ACCEPT_DOCUMENT" ]]
    ;;
  *) exit 2 ;;
esac
