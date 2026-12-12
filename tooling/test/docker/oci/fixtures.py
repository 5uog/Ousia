# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

import gzip
import hashlib
import io
import json
import pathlib
import subprocess
import sys
import tarfile
import tempfile


ROOT = pathlib.Path(__file__).resolve().parents[4]
VERIFIER = ROOT / 'tooling/docker/src/oci/verify-archive.py'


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


ARCHIVE_MEMBER_CONTENT = b'fixture'
IMAGE_ARCHITECTURE = 'amd64'
IMAGE_ALLOWED_MEMBER = 'usr/share/example'
IMAGE_DENIED_MEMBERS = ('workspace/source', 'home/ousia/.ssh/key', 'root/.npmrc', '../workspace/source')
IMAGE_MANIFEST_COUNT = 2
EMPTY_LAYER_DIGESTS = '[]'
WRONG_CONFIG_DIGEST = encode({'config': sha(b'other')})


def archive_layer():
  return archive_bytes([(IMAGE_ALLOWED_MEMBER, ARCHIVE_MEMBER_CONTENT)])


def saved_encodings(layer):
  return layer, gzip.compress(layer)


def saved_rejection_cases(layer):
  return (layer + b'bad', False), (layer, True)


def oci_archive(root, member, include_sbom=True):
  files = {}

  def add(data, media):
    value = sha(data)
    files['blobs/sha256/' + value.split(':')[1]] = data
    return {'digest': value, 'size': len(data), 'mediaType': media}

  layer = archive_bytes([(member, ARCHIVE_MEMBER_CONTENT)])
  config = add(
    encode(
      {
        'os': 'linux',
        'architecture': IMAGE_ARCHITECTURE,
        'config': {'User': 'ousia'},
        'rootfs': {'diff_ids': [sha(layer)]},
      },
    ),
    'application/vnd.oci.image.config.v1+json',
  )
  image = add(
    encode({'config': config, 'layers': [add(gzip.compress(layer), 'application/vnd.oci.image.layer.v1.tar+gzip')]}),
    'application/vnd.oci.image.manifest.v1+json',
  )
  image['platform'] = {'os': 'linux', 'architecture': IMAGE_ARCHITECTURE}

  predicates = ['https://slsa.dev/provenance/v1']
  if include_sbom:
    predicates.append('https://spdx.dev/Document')

  layers = [
    add(
      encode({'predicateType': predicate, 'subject': [{'digest': {'sha256': image['digest'].split(':')[1]}}]}),
      'application/vnd.in-toto+json',
    )
    for predicate in predicates
  ]
  attestation = add(
    encode({'config': add(b'{}', 'application/vnd.oci.image.config.v1+json'), 'layers': layers}),
    'application/vnd.oci.image.manifest.v1+json',
  )
  attestation['annotations'] = {
    'vnd.docker.reference.type': 'attestation-manifest',
    'vnd.docker.reference.digest': image['digest'],
  }
  files['index.json'] = encode({'manifests': [image, attestation]})

  path = root / 'oci.tar'
  path.write_bytes(archive_bytes(files.items()))
  return path


def saved_archive(root, layer, expected, duplicate=False):
  config = encode({'rootfs': {'diff_ids': [expected]}})
  metadata = root / 'metadata.json'
  metadata.write_bytes(encode({'config': sha(config)}))
  files = [
    ('manifest.json', encode([{'Config': 'config.json', 'Layers': ['layer.tar']}])),
    ('config.json', config),
    ('layer.tar', layer),
  ]

  if duplicate:
    files.append(('layer.tar', layer))

  archive = root / 'saved.tar'
  archive.write_bytes(archive_bytes(files))
  return archive, metadata


class ArchiveFixture:
  def setUp(self):
    self.work = tempfile.TemporaryDirectory()
    self.addCleanup(self.work.cleanup)
    self.root = pathlib.Path(self.work.name)

  def verify(self, mode, *args):
    return subprocess.run(
      [sys.executable, '-E', '-S', '-B', str(VERIFIER), mode, *map(str, args)], cwd=ROOT, capture_output=True, text=True
    )
