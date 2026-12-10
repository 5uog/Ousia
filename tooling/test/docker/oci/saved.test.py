# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

import gzip
import json
import unittest

from fixtures import ArchiveFixture, archive_bytes, encode, sha


class SavedArchiveTests(ArchiveFixture, unittest.TestCase):
    def saved(self, layer, expected, duplicate=False):
        config = encode({'rootfs': {'diff_ids': [expected]}})
        metadata = self.root / 'metadata.json'
        metadata.write_bytes(encode({'config': sha(config)}))
        files = [
            ('manifest.json', encode([{'Config': 'config.json', 'Layers': ['layer.tar']}])),
            ('config.json', config),
            ('layer.tar', layer),
        ]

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


if __name__ == '__main__':
    unittest.main()
