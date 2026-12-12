# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

context=$(mktemp -d "$RUNNER_TEMP/ousia-context-XXXXXXXX")
trap 'rm -rf "$context"' EXIT

mkdir "$context/input"
cp .dockerignore "$context/input/"

# A single deny-all followed by exact regular-file exceptions is the context contract.
mapfile -t rules < <(grep -vE '^(#|$)' .dockerignore)
test "${rules[0]}" = '**'

for rule in "${rules[@]:1}"; do
  [[ "$rule" =~ ^![[:alnum:]_.-]+(/[[:alnum:]_.-]+)*$ ]]
  file=${rule#!}
  [[ "$file" != .*/* && "$file" != */../* && "$file" != ../* ]]
  test -f "$file" && test ! -L "$file"
  git ls-files --error-unmatch -- "$file" >/dev/null
  cp --parents "$file" "$context/input/"
  printf '%s\n' "$file" >> "$context/expected"
done

. tooling/test/docker/fixtures/shell/context-denied.fixture.sh

for file in "${DOCKER_CONTEXT_DENIED_FILES[@]}"; do
  mkdir -p "$context/input/$(dirname "$file")"
  touch "$context/input/$file"
done

docker buildx build --file tooling/test/docker/fixtures/context.Dockerfile --output "type=local,dest=$context/output" "$context/input"
find "$context/output" -type f -printf '%P\n' | LC_ALL=C sort > "$context/actual"
LC_ALL=C sort -o "$context/expected" "$context/expected"
diff -u "$context/expected" "$context/actual"

for file in "${DOCKER_CONTEXT_DENIED_FILES[@]}"; do
  test ! -e "$context/output/$file"
done
