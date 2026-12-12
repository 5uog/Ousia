# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

import json
import unittest

from fixtures.workspace import ArchiveFixture
from helpers.verification import verify
from fixtures.image import (
  IMAGE_ARCHITECTURE,
  IMAGE_ALLOWED_MEMBER,
  IMAGE_DENIED_MEMBERS,
  IMAGE_MANIFEST_COUNT,
  oci_archive,
)


class ImageArchiveTests(ArchiveFixture, unittest.TestCase):
  def test_oci_attestation_and_source_boundaries(self):
    result = verify('oci', oci_archive(self.root, IMAGE_ALLOWED_MEMBER), IMAGE_ARCHITECTURE)
    self.assertEqual(result.returncode, 0, result.stderr)
    self.assertEqual(len(json.loads(result.stdout)['manifests']), IMAGE_MANIFEST_COUNT)

    for member in IMAGE_DENIED_MEMBERS:
      self.assertNotEqual(verify('oci', oci_archive(self.root, member), IMAGE_ARCHITECTURE).returncode, 0)
    self.assertNotEqual(
      verify('oci', oci_archive(self.root, IMAGE_ALLOWED_MEMBER, False), IMAGE_ARCHITECTURE).returncode,
      0,
    )


if __name__ == '__main__':
  unittest.main()
