#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

. "$FIXTURE_ROOT/tooling/automation/docker/config/shell/layout.env"

case "${0##*/}" in
  rustup)
    case "$*" in
      default | 'show active-toolchain') cat "$RUSTUP_HOME/$DOCKER_TOOLCHAIN_RECORD" ;;
      'component list --installed') cat "$RUSTUP_HOME/$DOCKER_TOOLCHAIN_COMPONENTS" ;;
      *) exit 1 ;;
    esac
    ;;
  rustc | cargo)
    version=$(cat "$RUSTUP_HOME/$DOCKER_TOOLCHAIN_RECORD")
    test "$*" = --version
    printf '%s %s\n' "${0##*/}" "${version%%-*}"
    ;;
  sleep)
    test "$*" = infinity
    printf '%s\n' "$*"
    ;;
  *)
    printf '%s\n' '1.0.0-fixture' > "$RUSTUP_HOME/$DOCKER_TOOLCHAIN_RECORD"
    printf '%s\n' 'cargo-fixture' 'rustc-fixture' > "$RUSTUP_HOME/$DOCKER_TOOLCHAIN_COMPONENTS"
    sha256sum "$DOCKER_RUST_DECLARATION" > "$RUSTUP_HOME/$DOCKER_TOOLCHAIN_HASH"
    sha256sum "${DOCKER_TOOLCHAIN_INPUTS[@]}" > "$RUSTUP_HOME/$DOCKER_TOOLCHAIN_INPUT_HASH"
    ;;
esac
