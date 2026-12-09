#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

if [[ "$1" == --list ]]; then
  if [[ -f "$OUSIA_TEST_LOG" ]]; then
    printf ja
  else
    printf en
  fi
else
  printf "%s\n" "$@" >> "$OUSIA_TEST_LOG"
  case "$*" in
    *EULA.en.txt*) exit 1 ;;
  esac
fi
