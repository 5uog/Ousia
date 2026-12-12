# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

def bind_matches($source; $destination; $readonly):
  any(.volumes[];
    .type == "bind" and .source == $source and .target == $destination
    and ((.read_only // false) == $readonly)
  );

.name as $project
| if (
    ($project | endswith("-" + $scope))
    and (.services | length > 0)
    and all(.services[]; .build.context == $root)
    and (.volumes | length > 0)
    and all(.volumes | to_entries[]; .value.name == ($project + "_" + .key))
    and (
      if $kind == "development" then
        .services.development
        | (.environment.OUSIA_NATIVE_RELEASE // "") != "true"
        and bind_matches($root; $workspace_mount; false)
      else
        all(.services | to_entries[];
          .key as $target | .value
          | .environment.OUSIA_NATIVE_RELEASE == "true"
          and bind_matches($root + "/.git"; $source_mount; true)
          and bind_matches($root + "/" + $bootstrap_source; $bootstrap_mount; true)
          and bind_matches($root + "/" + $artifact_directory + "/" + $target; $artifact_mount; false)
        )
      end
    )
  ) then $project else empty end
