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
import unittest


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


class ArchiveTests(unittest.TestCase):
    def setUp(self):
        self.work = tempfile.TemporaryDirectory()
        self.addCleanup(self.work.cleanup)
        self.root = pathlib.Path(self.work.name)

    def verify(self, mode, *args):
        return subprocess.run([sys.executable, '-I', str(VERIFIER), mode, *map(str, args)], cwd=ROOT, capture_output=True, text=True)

    def saved(self, layer, expected, duplicate=False):
        config = encode({'rootfs': {'diff_ids': [expected]}})
        metadata = self.root / 'metadata.json'
        metadata.write_bytes(encode({'config': sha(config)}))
        files = [('manifest.json', encode([{'Config': 'config.json', 'Layers': ['layer.tar']}])) , ('config.json', config), ('layer.tar', layer)]
        if duplicate:
            files.append(('layer.tar', layer))
        archive = self.root / 'saved.tar'
        archive.write_bytes(archive_bytes(files))
        return archive, metadata

    def test_saved_uncompressed_and_gzip(self):
        layer = archive_bytes([('usr/share/example', b'fixture')])
        for content in [layer, gzip.compress(layer)]:
            archive, metadata = self.saved(content, sha(layer))
            result = self.verify('saved', archive, metadata, json.dumps([sha(layer)]))
            self.assertEqual(result.returncode, 0, result.stderr)

    def test_saved_rejects_tampering_and_duplicate_members(self):
        layer = archive_bytes([('usr/share/example', b'fixture')])
        for content, duplicate in [(layer + b'bad', False), (layer, True)]:
            archive, metadata = self.saved(content, sha(layer), duplicate)
            self.assertNotEqual(self.verify('saved', archive, metadata, json.dumps([sha(layer)])).returncode, 0)
        archive, metadata = self.saved(layer, sha(layer))
        self.assertNotEqual(self.verify('saved', archive, metadata, '[]').returncode, 0)
        metadata.write_bytes(encode({'config': sha(b'other')}))
        self.assertNotEqual(self.verify('saved', archive, metadata, json.dumps([sha(layer)])).returncode, 0)

    def oci(self, member, include_sbom=True):
        files = {}
        def add(data, media):
            value = sha(data)
            files['blobs/sha256/' + value.split(':')[1]] = data
            return {'digest': value, 'size': len(data), 'mediaType': media}
        layer = archive_bytes([(member, b'fixture')])
        config = add(encode({'os': 'linux', 'architecture': 'amd64', 'config': {'User': 'ousia'}, 'rootfs': {'diff_ids': [sha(layer)]}}), 'application/vnd.oci.image.config.v1+json')
        image = add(encode({'config': config, 'layers': [add(gzip.compress(layer), 'application/vnd.oci.image.layer.v1.tar+gzip')]}), 'application/vnd.oci.image.manifest.v1+json')
        image['platform'] = {'os': 'linux', 'architecture': 'amd64'}
        predicates = ['https://slsa.dev/provenance/v1']
        if include_sbom:
            predicates.append('https://spdx.dev/Document')
        layers = [add(encode({'predicateType': predicate, 'subject': [{'digest': {'sha256': image['digest'].split(':')[1]}}]}), 'application/vnd.in-toto+json') for predicate in predicates]
        attestation = add(encode({'config': add(b'{}', 'application/vnd.oci.image.config.v1+json'), 'layers': layers}), 'application/vnd.oci.image.manifest.v1+json')
        attestation['annotations'] = {'vnd.docker.reference.type': 'attestation-manifest', 'vnd.docker.reference.digest': image['digest']}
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
