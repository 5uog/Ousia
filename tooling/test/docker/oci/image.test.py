# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

import gzip
import json
import unittest

from fixtures import ArchiveFixture, archive_bytes, encode, sha


class ImageArchiveTests(ArchiveFixture, unittest.TestCase):
  def oci(self, member, include_sbom=True):
    files = {}

    def add(data, media):
      value = sha(data)
      files['blobs/sha256/' + value.split(':')[1]] = data
      return {'digest': value, 'size': len(data), 'mediaType': media}

    layer = archive_bytes([(member, b'fixture')])
    config = add(
      encode(
        {'os': 'linux', 'architecture': 'amd64', 'config': {'User': 'ousia'}, 'rootfs': {'diff_ids': [sha(layer)]}}
      ),
      'application/vnd.oci.image.config.v1+json',
    )
    image = add(
      encode({'config': config, 'layers': [add(gzip.compress(layer), 'application/vnd.oci.image.layer.v1.tar+gzip')]}),
      'application/vnd.oci.image.manifest.v1+json',
    )
    image['platform'] = {'os': 'linux', 'architecture': 'amd64'}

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

    path = self.root / 'oci.tar'
    path.write_bytes(archive_bytes(files.items()))
    return path

  def test_oci_attestation_and_source_boundaries(self):
    result = self.verify('oci', self.oci('usr/share/example'), 'amd64')
    self.assertEqual(result.returncode, 0, result.stderr)
    self.assertEqual(len(json.loads(result.stdout)['manifests']), 2)

    for member in ['workspace/source', 'home/ousia/.ssh/key', 'root/.npmrc', '../workspace/source']:
      self.assertNotEqual(self.verify('oci', self.oci(member), 'amd64').returncode, 0)
    self.assertNotEqual(self.verify('oci', self.oci('usr/share/example', False), 'amd64').returncode, 0)


if __name__ == '__main__':
  unittest.main()
