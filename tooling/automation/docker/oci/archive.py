# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

import hashlib
import json
import pathlib
import re
import subprocess
import tarfile


ROOT = pathlib.Path(__file__).resolve().parents[4]
POLICY = {
  **json.loads((ROOT / 'tooling/automation/docker/config/data/oci-runtime.json').read_text(encoding='utf-8')),
  **json.loads((ROOT / 'tooling/automation/docker/config/data/oci-security.json').read_text(encoding='utf-8')),
}
FORMAT = {
  **json.loads((ROOT / 'tooling/automation/docker/constants/archive-format.json').read_text(encoding='utf-8')),
  **json.loads((ROOT / 'tooling/automation/docker/constants/attestation-format.json').read_text(encoding='utf-8')),
}
ALGORITHM = POLICY['algorithm']


def digest(stream):
  return ALGORITHM + ':' + hashlib.file_digest(stream, ALGORITHM).hexdigest()


def archive_file(archive, name):
  matches = [member for member in archive.getmembers() if member.name == name]
  assert len(matches) == 1 and matches[0].isfile(), name
  return archive.extractfile(matches[0])


def blob(archive, descriptor):
  algorithm, value = descriptor['digest'].split(':', 1)
  assert algorithm == ALGORITHM, descriptor
  assert len(value) == hashlib.new(ALGORITHM).digest_size * 2, descriptor
  assert re.fullmatch(r'[0-9a-f]+', value), descriptor

  name = f'{FORMAT["blobDirectory"]}/{algorithm}/{value}'
  with archive_file(archive, name) as stream:
    assert stream.seek(0, 2) == descriptor['size'], descriptor
    stream.seek(0)
    assert digest(stream) == descriptor['digest'], descriptor
  return archive_file(archive, name)


def document(archive, descriptor):
  with blob(archive, descriptor) as stream:
    return json.load(stream)


def source_fingerprints():
  tracked = subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT).decode().split('\0')
  hashes = {}

  for name in filter(None, tracked):
    path = ROOT / name
    if path.is_file() and path.stat().st_size >= POLICY['sourceFingerprintMinimumBytes']:
      with path.open('rb') as stream:
        hashes.setdefault(path.stat().st_size, set()).add(digest(stream))

  return hashes


def under(name, directories):
  return any(name == directory or name.startswith(directory + '/') for directory in directories)


def verify_layer_content(archive, layer, source_hashes):
  with blob(archive, layer) as stream, tarfile.open(fileobj=stream, mode='r|*') as contents:
    for member in contents:
      path = pathlib.PurePosixPath(member.name)
      assert '..' not in path.parts, member.name

      name = str(path).lstrip('/')
      assert not (under(name, POLICY['protectedDirectories']) and not member.isdir()), name
      assert not under(name, POLICY['credentialDirectories']), name
      assert name not in POLICY['credentialFiles'], name

      if member.isfile() and member.size in source_hashes:
        with contents.extractfile(member) as stream:
          assert digest(stream) not in source_hashes[member.size], name
