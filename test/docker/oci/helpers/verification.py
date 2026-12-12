# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

import pathlib
import subprocess
import sys


ROOT = pathlib.Path(__file__).resolve().parents[4]
VERIFIER = ROOT / 'tooling/automation/docker/oci/verify-archive.py'


def verify(mode, *args):
  return subprocess.run(
    [sys.executable, '-E', '-S', '-B', str(VERIFIER), mode, *map(str, args)], cwd=ROOT, capture_output=True, text=True
  )
