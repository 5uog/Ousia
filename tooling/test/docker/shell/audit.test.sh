# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

repository=$PWD
fixture="$repository/tooling/test/docker/shell/audit.fixture.sh"
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT

. tooling/docker/config/shell/scanner.env

case "$(uname -m)" in
  x86_64) architecture=amd64; target=linux-x64 ;;
  aarch64) architecture=arm64; target=linux-arm64 ;;
  *) exit 1 ;;
esac

run_case() (
  local name=$1 expected=$2 execution=$3
  shift 3
  local directory="$root/$name" status=0
  mkdir -p "$directory/runner/$DOCKER_IMAGE_WORK_DIRECTORY"
  ln -s "$repository/tooling" "$directory/tooling"
  cd "$directory"

  export RUNNER_TEMP="$directory/runner" BUILD_ARCHITECTURE="$architecture" BUILD_TARGET="$target"
  export OUSIA_DOCKER_DEVELOPMENT_IMAGE=fixture-development OUSIA_DOCKER_BUILD_IMAGE=fixture-build
  export FIXTURE_TRACE="$directory/trace"
  export FIXTURE_DEVELOPMENT_VULNERABILITY_STATUS="${FIXTURE_DEVELOPMENT_VULNERABILITY_STATUS:-0}"
  export FIXTURE_BUILD_VULNERABILITY_STATUS="${FIXTURE_BUILD_VULNERABILITY_STATUS:-0}"
  export FIXTURE_SECRET_STATUS="${FIXTURE_SECRET_STATUS:-0}" FIXTURE_REPORT_STATUS="${FIXTURE_REPORT_STATUS:-0}"
  export FIXTURE_IDENTITY_STATUS="${FIXTURE_IDENTITY_STATUS:-0}"
  export FIXTURE_DEVELOPMENT_STATUS="${FIXTURE_DEVELOPMENT_STATUS:-0}" FIXTURE_DISTRIBUTION_STATUS="${FIXTURE_DISTRIBUTION_STATUS:-0}"

  local receipt="$RUNNER_TEMP/$DOCKER_IMAGE_WORK_DIRECTORY/$DOCKER_IMAGE_RECEIPT"
  touch "$FIXTURE_TRACE" "$receipt"

  env BASH_ENV="$fixture" bash tooling/docker/scripts/validate.sh "$@" > validation.log 2>&1 || status=$?
  if [ "$expected" = pass ]; then
    test "$status" -eq 0 || { cat validation.log; return 1; }
  else
    test "$status" -ne 0
  fi

  local trace=()
  if [ "$FIXTURE_IDENTITY_STATUS" -eq 0 ]; then
    trace+=(vulnerability)
    if [ "$FIXTURE_REPORT_STATUS" -eq 0 ]; then
      trace+=(secret vulnerability secret)
      for stage in development build; do
        local vulnerability=$FIXTURE_DEVELOPMENT_VULNERABILITY_STATUS
        if [ "$stage" = build ]; then vulnerability=$FIXTURE_BUILD_VULNERABILITY_STATUS; fi

        test "$(cat "$DOCKER_AUDIT_DIRECTORY/$stage-status.txt")" = "$(printf 'vulnerability=%s\nsecret=%s\n' "$vulnerability" "$FIXTURE_SECRET_STATUS")"
        grep -qx vulnerability "$DOCKER_AUDIT_DIRECTORY/$stage-vulnerabilities.log"
      done
    fi
  fi

  case "$execution" in
    full) trace+=(startup development shutdown distribution) ;;
    development) trace+=(startup development shutdown) ;;
    none) ;;
    *) return 1 ;;
  esac

  if [ "${#trace[@]}" -gt 0 ]; then
    printf '%s\n' "${trace[@]}" | diff -u - "$FIXTURE_TRACE"
  else
    test ! -s "$FIXTURE_TRACE"
  fi

  if [ "$expected" = pass ]; then
    bash tooling/docker/scripts/audit-receipt.sh verify

    if [ "$FIXTURE_DEVELOPMENT_VULNERABILITY_STATUS" -eq 0 ] && [ "$FIXTURE_BUILD_VULNERABILITY_STATUS" -eq 0 ]; then
      bash tooling/docker/scripts/audit-receipt.sh verify --require-clean-images
    elif bash tooling/docker/scripts/audit-receipt.sh verify --require-clean-images >/dev/null 2>&1; then
      return 1
    fi
  else
    test ! -e "$receipt"
    if bash tooling/docker/scripts/audit-receipt.sh verify >/dev/null 2>&1; then return 1; fi
  fi
)

run_case clean pass full
FIXTURE_DEVELOPMENT_VULNERABILITY_STATUS=10 FIXTURE_BUILD_VULNERABILITY_STATUS=10 run_case findings pass full
FIXTURE_DEVELOPMENT_VULNERABILITY_STATUS=10 run_case development-findings pass full
FIXTURE_BUILD_VULNERABILITY_STATUS=10 run_case build-findings pass full
FIXTURE_BUILD_VULNERABILITY_STATUS=10 run_case publication-findings fail none --require-clean-images
run_case publication-clean pass full --require-clean-images
FIXTURE_DEVELOPMENT_VULNERABILITY_STATUS=1 run_case scanner-error fail none
FIXTURE_BUILD_VULNERABILITY_STATUS=125 run_case docker-error fail none
FIXTURE_DEVELOPMENT_VULNERABILITY_STATUS=10 FIXTURE_SECRET_STATUS=1 run_case secret-findings fail none
FIXTURE_DEVELOPMENT_VULNERABILITY_STATUS=10 FIXTURE_REPORT_STATUS=10 run_case report-error fail none
FIXTURE_IDENTITY_STATUS=1 run_case identity-error fail none
FIXTURE_BUILD_VULNERABILITY_STATUS=10 FIXTURE_DEVELOPMENT_STATUS=1 run_case development-error fail development
FIXTURE_BUILD_VULNERABILITY_STATUS=10 FIXTURE_DISTRIBUTION_STATUS=1 run_case distribution-error fail full
