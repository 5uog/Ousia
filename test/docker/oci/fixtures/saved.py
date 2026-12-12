# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

import gzip

from fixtures.image import ARCHIVE_MEMBER_CONTENT, IMAGE_ALLOWED_MEMBER
from helpers.archive import archive_bytes, encode, sha


EMPTY_LAYER_DIGESTS = '[]'
WRONG_CONFIG_DIGEST = encode({'config': sha(b'other')})


def archive_layer():
  return archive_bytes([(IMAGE_ALLOWED_MEMBER, ARCHIVE_MEMBER_CONTENT)])


def saved_encodings(layer):
  return layer, gzip.compress(layer)


def saved_rejection_cases(layer):
  return (layer + b'bad', False), (layer, True)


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
