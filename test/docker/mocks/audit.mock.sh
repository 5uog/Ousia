# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

sudo() {
  return 0
}

skopeo() {
  test "$1" = copy
}

node() {
  test "$1" = tooling/automation/docker/scripts/javascript/verify-editor.mjs
}

python3() {
  test "$*" = "-E -S -B test/docker/oci/image.test.py" || test "$*" = "-E -S -B test/docker/oci/saved.test.py"
}

bash() {
  case "$1" in
    tooling/automation/docker/scripts/verify-context.sh | tooling/automation/docker/scripts/verify-compose.sh | test/docker/shell/queries.test.sh | test/docker/shell/audit-receipt.test.sh | test/docker/shell/audit.test.sh)
      return 0
      ;;
    tooling/automation/docker/scripts/verify-image.sh)
      printf '%s\n' '{}'
      ;;
    tooling/automation/docker/scripts/verify-loaded-image.sh)
      return "$FIXTURE_IDENTITY_STATUS"
      ;;
    *) command bash "$@" ;;
  esac
}

tee() {
  if [ "$FIXTURE_REPORT_STATUS" -ne 0 ]; then
    cat >/dev/null
    return "$FIXTURE_REPORT_STATUS"
  fi

  command tee "$@"
}

docker() {
  case "$1 $2" in
    'buildx create') return 0 ;;
    'buildx build')
      for argument in "$@"; do
        if [[ "$argument" = type=oci,dest=* ]]; then
          printf '%s\n' "$argument" > "${argument#type=oci,dest=}"
          return 0
        fi
      done
      return 1
      ;;
    'image inspect') cat test/docker/fixtures/data/daemon-image.json ;;
    'save '*) printf '%s\n' "$2" > "$4" ;;
    'run --rm')
      if [[ "$*" = *'--scanners vuln --severity HIGH,CRITICAL --exit-code 10' ]]; then
        printf '%s\n' vulnerability >> "$FIXTURE_TRACE"
        printf '%s\n' vulnerability
        if [ "$(cat "$RUNNER_TEMP/image.tar")" = "$OUSIA_DOCKER_DEVELOPMENT_IMAGE" ]; then
          return "$FIXTURE_DEVELOPMENT_VULNERABILITY_STATUS"
        fi
        return "$FIXTURE_BUILD_VULNERABILITY_STATUS"
      fi

      if [[ "$*" = *'--scanners secret --exit-code 1 --format json --output /tmp/secret-audit.json' ]]; then
        printf '%s\n' secret >> "$FIXTURE_TRACE"
        return "$FIXTURE_SECRET_STATUS"
      fi

      return 1
      ;;
    'compose up') printf '%s\n' startup >> "$FIXTURE_TRACE" ;;
    'compose exec')
      case "$6" in
        tooling/automation/docker/scripts/write-mount-probe.sh) command bash "$6" "$7" ;;
        tooling/automation/docker/scripts/check.sh)
          printf '%s\n' development >> "$FIXTURE_TRACE"
          return "$FIXTURE_DEVELOPMENT_STATUS"
          ;;
        *) return 1 ;;
      esac
      ;;
    'compose logs') printf '%s\n' startup ;;
    'compose down') printf '%s\n' shutdown >> "$FIXTURE_TRACE" ;;
    'compose -f')
      test "$4" = run || return 1
      printf '%s\n' distribution >> "$FIXTURE_TRACE"
      return "$FIXTURE_DISTRIBUTION_STATUS"
      ;;
    *) return 1 ;;
  esac
}
