# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

import json
import unittest

from fixtures.workspace import ArchiveFixture
from helpers.verification import verify
from helpers.archive import sha
from fixtures.saved import (
  archive_layer,
  saved_archive,
  saved_encodings,
  saved_rejection_cases,
  WRONG_CONFIG_DIGEST,
  EMPTY_LAYER_DIGESTS,
)


class SavedArchiveTests(ArchiveFixture, unittest.TestCase):
  def test_saved_uncompressed_and_gzip(self):
    layer = archive_layer()
    for content in saved_encodings(layer):
      archive, metadata = saved_archive(self.root, content, sha(layer))
      result = verify('saved', archive, metadata, json.dumps([sha(layer)]))
      self.assertEqual(result.returncode, 0, result.stderr)

  def test_saved_rejects_tampering_and_duplicate_members(self):
    layer = archive_layer()
    for content, duplicate in saved_rejection_cases(layer):
      archive, metadata = saved_archive(self.root, content, sha(layer), duplicate)
      self.assertNotEqual(verify('saved', archive, metadata, json.dumps([sha(layer)])).returncode, 0)

    archive, metadata = saved_archive(self.root, layer, sha(layer))
    self.assertNotEqual(verify('saved', archive, metadata, EMPTY_LAYER_DIGESTS).returncode, 0)
    metadata.write_bytes(WRONG_CONFIG_DIGEST)
    self.assertNotEqual(verify('saved', archive, metadata, json.dumps([sha(layer)])).returncode, 0)


if __name__ == '__main__':
  unittest.main()
