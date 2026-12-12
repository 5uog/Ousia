/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const changelogFixture = Object.freeze({
  temporaryScope: "ousia-changelog-",
  body: "## Changes\n\n- Preserved release content.\n",
  bodyMarker: "Preserved release content.",
  extension: ".md",
  linkDirectory: "docs/releases",
  revisedBody: "## Changes\n\n- Revised body.\n",
  escapedTag: "v0.0.1",
  escapedTitle: "[Model] *literal* &copy; <value>",
  escapedLink: String.raw`- [[v0.0.1] \[Model\] \*literal\* \&copy; \<value\>](docs/releases/v0.0.1.md)`,

  stableTag: "v0.1.1",
  stableTitle: "Stable release",
  latestTitle: "Second release",
  earlierTag: "v0.1.0",
  earlierTitle: "First release",
  incorrectTitle: "Incorrect title",
  missingLink: "docs/releases/missing.md",
  candidateTag: "v0.1.1-rc.1",
  candidateTitle: "Candidate",
  revisedTitle: "Corrected candidate",
  candidateLink: "- [[v0.1.1-rc.1] Candidate](docs/releases/v0.1.1-rc.1.md)",
  revisedLink: "- [[v0.1.1-rc.1] Corrected candidate](docs/releases/v0.1.1-rc.1.md)",
  rangeTag: "v0.1.1-rc.8.3",
  rangeLabel: "v0.1.1-rc.8.2 – v0.1.1-rc.8.3",
  rangeTitle: "Combined release",
  rangeLink: "- [[v0.1.1-rc.8.2 – v0.1.1-rc.8.3] Combined release](docs/releases/v0.1.1-rc.8.3.md)",
  invalidFilename: "v0.1.0.md",
  invalidBytes: [0xff]
});

/** @type {readonly [string, string][]} */
export const releaseInputs = Object.freeze([
  ["v0.1.1-rc.4.9", "Ninth revision"],
  ["v0.1.1-rc.4", "Initial revision"],
  ["v0.0.0", "Origin"],
  ["v0.1.1", "Stable release"],
  ["v0.1.1-rc.4.10", "Tenth revision"],
  ["v0.1.1-rc.9007199254740993", "Larger identifier"],
  ["v0.1.1-rc.9007199254740992", "Smaller identifier"],
  ["v1.0.0-rc.1", "Next major version"],
  ["v0.2.0-rc.1", "Next minor version"],
  ["v0.1.2-rc.1", "Next patch version"]
]);

export const expectedOrder = Object.freeze([
  ["v1.0.0-rc.1", "Next major version"],
  ["v0.2.0-rc.1", "Next minor version"],
  ["v0.1.2-rc.1", "Next patch version"],
  ["v0.1.1", "Stable release"],
  ["v0.1.1-rc.9007199254740993", "Larger identifier"],
  ["v0.1.1-rc.9007199254740992", "Smaller identifier"],
  ["v0.1.1-rc.4.10", "Tenth revision"],
  ["v0.1.1-rc.4.9", "Ninth revision"],
  ["v0.1.1-rc.4", "Initial revision"],
  ["v0.0.0", "Origin"]
]);

/** @type {readonly [string, string][]} */
export const malformedDocuments = Object.freeze([
  ["v0.1.1-rc.01.md", "# [v0.1.1-rc.01] Invalid version\n"],
  ["v0.1.0.MD", "# [v0.1.0] Invalid extension\n"],
  ["v0.1.0.md", "# [v0.1.2] Wrong tag\n"],
  ["v0.1.0.md", "# [v0.1.0] \n"],
  ["v0.1.0.md", "## [v0.1.0] Wrong heading level\n"],
  ["v0.1.1-rc.8.3.md", "# [v0.1.1-rc.8.2 – v0.1.1-rc.8.4] Wrong endpoint\n"],
  ["v0.1.1-rc.8.3.md", "# [v0.1.1-rc.8.4 – v0.1.1-rc.8.3] Reversed range\n"],
  ["v0.1.1-rc.8.3.md", "# [v0.1.1-rc.8.3 – v0.1.1-rc.8.3] Identical endpoints\n"],
  ["v0.1.1-rc.8.3.md", "# [v0.1.1-rc.08.2 – v0.1.1-rc.8.3] Invalid version\n"],
  ["v0.1.1-rc.8.3.md", "# [v0.1.1-rc.8.2 – v0.1.1-rc.8.3] \n"]
]);

export const changelogCases = {
  setup: { split: "\n", startsWith: "- " },

  changelogOrder: {
    reconcileChangelogSecond: false,
    expectedReadFileSync: () => /[^\n]\n$/u,
    reconcileChangelogSecondEnabled: true
  },

  changelogIntegrity: { reconcileChangelogSecond: true, reconcileChangelogSecondDisabled: false, replaceSecond: "" },

  changelogDocuments: { reconcileChangelogSecond: false, reconcileChangelogSecondEnabled: true }
};
