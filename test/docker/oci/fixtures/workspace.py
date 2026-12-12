# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

import pathlib
import tempfile


class ArchiveFixture:
  def setUp(self):
    self.work = tempfile.TemporaryDirectory()
    self.addCleanup(self.work.cleanup)
    self.root = pathlib.Path(self.work.name)
