# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

import gzip

from helpers.archive import archive_bytes, encode, sha


ARCHIVE_MEMBER_CONTENT = b'fixture'
IMAGE_ARCHITECTURE = 'amd64'
IMAGE_ALLOWED_MEMBER = 'usr/share/example'
IMAGE_DENIED_MEMBERS = ('workspace/source', 'home/ousia/.ssh/key', 'root/.npmrc', '../workspace/source')
IMAGE_MANIFEST_COUNT = 2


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
