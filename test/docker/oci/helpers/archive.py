# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

import hashlib
import io
import json
import tarfile


def sha(data):
  return 'sha256:' + hashlib.sha256(data).hexdigest()


def encode(value):
  return json.dumps(value).encode()


def archive_bytes(files):
  stream = io.BytesIO()
  with tarfile.open(fileobj=stream, mode='w') as archive:
    for name, data in files:
      member = tarfile.TarInfo(name)
      member.size = len(data)
      archive.addfile(member, io.BytesIO(data))
  return stream.getvalue()
