/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const updatesCases = {
  setup: {
    compileSources: () => ["config", "storage", "app/startup/updates"],
    fixtureDigest: /** @type {const} */ ("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"),
    draft: false,
    includes: "-rc.",
    state: "uploaded",
    size: 3,
    revision: "fixture",
    repeat: "a",
    repeatValue64: 64,
    repeatB: "b",
    sample: "exe",
    samplePkg: "pkg",
    sampleAppImage: "AppImage",
    version: /** @type {const} */ ("0.1.1-rc.5"),
    artifactNamesSecond: "x64",
    generateKeyPairSync: /** @type {const} */ ("ed25519"),
    sign: null,
    prerelease: true,
    export: () => ({ type: /** @type {const} */ ("spki"), format: /** @type {const} */ ("pem") })
  },

  settingsUpdateSelection: {
    updateRelease: "0.1.1-rc.4.9",
    updateReleaseValue011Rc414: "0.1.1-rc.4.14",
    updateReleaseValue011Rc415: "0.1.1-rc.4.15",
    updateReleaseSecond: "arm64",
    updateReleaseValue011Rc5: "0.1.1-rc.5",
    draft: true,
    updateReleaseValue010: "0.1.0",

    compareProductVersions: "0.1.1-rc.4.10",
    compareProductVersionsSecond: "0.1.1-rc.4.9",

    selectReleaseSecond: "0.1.1-rc.4.13",
    selectReleaseThird: "rc",
    selectReleaseFourth: "win32",
    selectReleaseFifth: "x64",
    expectedVersion: /** @type {const} */ ("0.1.1-rc.4.14"),

    selectReleaseThirdStable: "stable",

    updateReleaseValue011: "0.1.1",
    expectedVersionValue011: /** @type {const} */ ("0.1.1"),

    selectReleaseSecondValue011Rc414: "0.1.1-rc.4.14",

    selectReleaseThirdAll: "all",

    updateReleaseValue012Rc1: "0.1.2-rc.1",
    expectedVersionValue012Rc1: /** @type {const} */ ("0.1.2-rc.1"),

    selectReleaseSecondValue011: "0.1.1",

    compareProductVersionsValue011Rc53: "0.1.1-rc.5.3",
    compareProductVersionsSecondValue011Rc52: "0.1.1-rc.5.2",

    updateReleaseValue011Rc53: "0.1.1-rc.5.3",
    selectReleaseSecondValue011Rc52: "0.1.1-rc.5.2",
    expectedVersionValue011Rc53: /** @type {const} */ ("0.1.1-rc.5.3"),

    compareProductVersionsValue011Rc5: "0.1.1-rc.5",
    compareProductVersionsSecondValue011Rc413: "0.1.1-rc.4.13",

    compareProductVersionsValue011Rc51: "0.1.1-rc.5.1",
    compareProductVersionsSecondValue011Rc5: "0.1.1-rc.5",

    compareProductVersionsValue011Rc52: "0.1.1-rc.5.2",
    compareProductVersionsSecondValue011Rc51: "0.1.1-rc.5.1",

    updateReleaseValue011Rc52: "0.1.1-rc.5.2",
    selectReleaseSecondValue011Rc51: "0.1.1-rc.5.1",
    expectedVersionValue011Rc52: /** @type {const} */ ("0.1.1-rc.5.2"),

    updateReleaseValue011Rc51: "0.1.1-rc.5.1",
    selectReleaseSecondValue011Rc5: "0.1.1-rc.5",
    expectedVersionValue011Rc51: /** @type {const} */ ("0.1.1-rc.5.1"),

    expectedVersionValue011Rc5: /** @type {const} */ ("0.1.1-rc.5")
  },

  settingsUpdateDiscovery: {
    get: "page",
    headers: () => ({ link: '<https://api.github.com/example>; rel="next"' }),
    headers2: () => ({}),
    expectedPages: () => ["1", "2"],
    expectedReleases: () => [1, 2],
    response: null,
    responseSecond: () => ({
      status: 429,
      headers: { "retry-after": "3600" }
    })
  },

  settingsUpdateAcquisition: {
    joinSecond: "ousia-update-test-",
    updateRelease: "0.1.1-rc.4.14",
    selectReleaseSecond: "0.1.1-rc.4.13",
    selectReleaseThird: "rc",
    selectReleaseFourth: "win32",
    selectReleaseFifth: "x64",
    response: "abc",
    expectedReadFileSync: /** @type {const} */ ("abc"),
    responseAbd: "abd",
    responseNull: null,
    responseSecond: () => ({
      status: 302,
      headers: { location: "https://example.invalid/artifact" }
    })
  },

  settingsUpdateNotesAcknowledgement: { recorded: "0.1.1-rc.4.13", createReleaseNotesSecond: "0.1.1-rc.4.14", createReleaseNotesThird: "# [v0.1.1-rc.4.14] Fixture", startup: true, expectedVersion: /** @type {const} */ ("0.1.1-rc.4.14"), startupDisabled: false, expectedRecorded: /** @type {const} */ ("0.1.1-rc.4.14") },

  settingsUpdateNotesDocument: {
    title: /** @type {const} */ ("[v0.1.1-rc.5 – v0.1.1-rc.5.1] Fixture"),

    body: /** @type {const} */ ("\r\n## Changes\r\n\r\n- First change\r\n"),

    releaseNotesPath: "0.1.1-rc.4.10",
    expectedReleaseNotesPath: /** @type {const} */ ("docs/releases/v0.1.1-rc.4.10.md"),

    bodyEmpty: "",

    recorded: "0.1.1-rc.5",

    createReleaseNotesSecond: "0.1.1-rc.5.1",

    startup: true,

    expectedRecorded: /** @type {const} */ ("0.1.1-rc.5.1")
  },

  settingsUpdateNotesRendering: {
    moduleExports: () => ({ ReleaseNotesDialog: undefined }),
    compileFunctionSecond: () => ["exports", "require"],
    version: /** @type {const} */ ("0.1.1-rc.5.1"),
    join: "",
    join2: "## Changes",
    join3: "- **Bold** and `code`",
    join4: "- *Emphasis*",
    joinValue1Numbered: "1. Numbered",
    join5: "<script>alert(1)</script>",
    join6: "[Unsafe](javascript:alert(1))",
    join7: "\n",
    expectedHtml: () => /<dialog[^>]*aria-labelledby="[^"]+"/u,
    expectedHtml2: () => /<h1[^>]*>\[v0\.1\.1-rc\.5\.1\] Fixture<\/h1>/u,
    expectedLength: /** @type {const} */ (2),
    expectedHtml3: () => /ui\.updates\.notes\.current/u,
    expectedHtml4: () => /<h2>Changes<\/h2>/u,
    expectedHtml5: () => /<ul>\s*<li><strong>Bold<\/strong> and <code>code<\/code><\/li>\s*<li><em>Emphasis<\/em><\/li>\s*<\/ul>/u,
    expectedHtml6: () => /<ol>\s*<li>Numbered<\/li>\s*<\/ol>/u,
    expectedHtml7: () => /&lt;script&gt;/u,
    expectedHtml8: () => /<script|href="javascript:/iu,
    expectedHtml9: () => /<\/article><div class="release-notes-actions"><button[^>]*>ui\.updates\.notes\.close<\/button>/u
  },

  settingsUpdateBackup: {
    joinSecond: "ousia-update-backup-",
    joinSecondSource: "source",
    kind: "fixture",
    origin: "fixture",
    from: "backup content",
    writeWithFiles: "backup-fixture",
    writeWithFilesSecond: () => ({ saved: 17 }),
    map: "fixture",
    write: "backup-fixture",
    writeSecond: () => ({ saved: 23 }),
    read: "backup-fixture",
    expectedRead: () => ({ saved: 17 }),
    references: "backup-fixture",
    get: "fixture",
    expectedToString: /** @type {const} */ ("backup content"),
    expectedReadSaved: () => ({ saved: 23 }),
    writeFileSyncSecond: "tampered"
  },

  settingsUpdatePreferencesMigration: {
    joinSecond: "ousia-update-preferences-",

    version: 1,
    revision: 7,
    channel: "rc",
    automaticCheck: true,

    expectedRevision: /** @type {const} */ (7),

    expectedVersion: /** @type {const} */ (5),

    expectedChannel: /** @type {const} */ ("all"),

    expectedApplyTiming: /** @type {const} */ ("manual"),

    backupBeforeUpdate: false,
    applyTiming: "restart",

    expectedApplyTimingRestart: /** @type {const} */ ("restart"),

    versionValue2: 2,
    revisionValue9: 9,
    channelStable: "stable",

    expectedChannelStable: /** @type {const} */ ("stable"),

    deferredVersion: "0.1.1-rc.5.2",
    interval: "weekly",

    versionValue3: 3,
    revisionValue11: 11,

    versionValue5: 5,
    channelAll: "all",

    writeVersionedSecond: 11,

    expectedChannelRc: /** @type {const} */ ("rc")
  },

  settingsUpdateAuthentication: {
    verifyReleaseSignature: "0.1.1-rc.6",

    repeat: "0",
    repeatValue64: 64,

    revision: "revised",
    repeatC: "c",

    signedUpdateFixture: "win32",
    signedUpdateFixtureSecond: "exe",

    platform: "win32",
    arch: "x64",
    current: "0.1.1-rc.4.13",
    executable: "unused",
    root: "unused",

    path: "unused",

    selectReleaseSecond: "0.1.1-rc.4.13",
    selectReleaseThird: "rc",
    selectReleaseFourth: "win32",
    selectReleaseFifth: "x64"
  },

  settingsUpdateControls: {
    controls: () => ({ UpdateSelect: undefined, UpdateSwitch: undefined, UpdateSettingLabel: undefined }),
    moduleExports: () => ({ UpdateSettings: undefined }),
    compileFunctionSecond: () => ["exports", "require"],
    type: "timing",
    interval: "weekly",
    supported: true,
    status: "ready",
    phase: "reserved",
    revision: 5,
    updateRelease: "0.1.1-rc.5.3",
    selectReleaseSecond: "0.1.1-rc.5.2",
    selectReleaseThird: "all",
    selectReleaseFourth: "win32",
    selectReleaseFifth: "x64",
    render: false,
    renderSecond: null,
    expectedValue: /** @type {const} */ ("weekly"),
    actionSecond: "ui.updates.check.now",
    actionSecondUiUpdatesDeferUnavailable: "ui.updates.defer.unavailable",
    renderEnabled: true,
    renderThird: null,
    renderFourth: true,
    expectedMap: () => ["stable", "rc", "all"],
    actionSecondUiUpdatesDeferAction011Rc53: "ui.updates.defer.action:0.1.1-rc.5.3",
    at: -1,
    expectedExpectedRevision: /** @type {const} */ (5),
    expectedDeferredVersion: /** @type {const} */ ("0.1.1-rc.5.3"),
    renderThirdValue011Rc52: "0.1.1-rc.5.2",
    actionSecondUiUpdatesDeferClear011Rc52: "ui.updates.defer.clear:0.1.1-rc.5.2",
    renderThirdValue011Rc53: "0.1.1-rc.5.3",
    renderFourthDisabled: false,
    renderFifth: true,
    includes: "ui.updates.apply.unavailable",
    renderSixth: true,
    actionSecondUiUpdatesApplyCancel: "ui.updates.apply.cancel"
  },

  settingsUpdateDeferral: {
    joinSecond: "ousia-update-deferral-",

    updateRelease: "0.1.1-rc.5.2",

    current: "0.1.1-rc.5.1",
    platform: "win32",
    arch: "x64",
    supported: true,
    createReleaseNotesSecond: "0.1.1-rc.5.1",
    createReleaseNotesThird: "# [v0.1.1-rc.5.1] Fixture",
    response: "abc",
    joinSecondOusiaExe: "Ousia.exe",
    joinSecondStaged: "staged",

    defer: "0.1.1-rc.5.2",

    check: false,

    expectedVersion: /** @type {const} */ ("0.1.1-rc.5.2"),

    expectedDeferredVersion: /** @type {const} */ ("0.1.1-rc.5.2"),

    expectedNotices: /** @type {const} */ (2),

    updateReleaseValue011Rc53: "0.1.1-rc.5.3",

    expectedNoticesValue3: /** @type {const} */ (3),

    expectedVersionValue011Rc53: /** @type {const} */ ("0.1.1-rc.5.3"),

    deferValue011Rc53: "0.1.1-rc.5.3",

    expectedDeferredVersionValue011Rc53: /** @type {const} */ ("0.1.1-rc.5.3"),

    deferNull: null,

    expectedNoticesValue4: /** @type {const} */ (4),

    channel: "stable",

    expectedStatus: /** @type {const} */ ("upToDate"),

    updateReleaseValue011: "0.1.1",

    expectedVersionValue011: /** @type {const} */ ("0.1.1"),

    deferValue011: "0.1.1",

    expectedDeferredVersionValue011: /** @type {const} */ ("0.1.1")
  },

  settingsUpdateApplication: {
    joinSecond: "ousia-update-application-",
    signedUpdateFixture: "win32",
    signedUpdateFixtureSecond: "msi",
    joinSecondOusiaExe: "Ousia.exe",
    writeFileSyncSecond: "old",
    joinSecondUninstallOusiaExe: "Uninstall Ousia.exe",
    writeFileSyncSecondUninstaller: "uninstaller",
    platform: "win32",
    arch: "x64",
    current: "0.1.1-rc.4.13",
    joinSecondStaged: "staged",
    expectedReadFileSync: /** @type {const} */ ("abc"),
    supported: true,
    createReleaseNotesSecond: "0.1.1-rc.4.13",
    createReleaseNotesThird: "# [v0.1.1-rc.4.13] Fixture",
    response: "abc",
    applicationFailure: () => ({ id: /** @type {const} */ ("error.updates.unavailable") }),
    joinSecondDownloads: "downloads",
    push: "backup",
    applicationFailureId: () => ({ id: /** @type {const} */ ("error.storage.backup") }),
    pushReveal: "reveal",
    expectedCapability: /** @type {const} */ ("restart"),
    expectedPhase: /** @type {const} */ ("idle"),
    expectedCalls: () => ["reveal"],
    length: 0,
    automaticInstall: true,
    applyTiming: "restart",
    expectedPhaseReserved: /** @type {const} */ ("reserved"),
    includes: "log.updates.apply.reserved",
    expectedCalls2: () => [],
    beginShutdown: false,
    applicationFailure2: () => ({ id: /** @type {const} */ ("error.runtime.process") }),
    expectedCalls3: () => ["backup"],
    beginShutdownEnabled: true,
    expectedPhaseApplying: /** @type {const} */ ("applying"),
    prepareRestartSecond: false,
    expectedValue: /** @type {const} */ ("function"),
    expectedCalls4: () => ["backup", "backup"],
    expectedCalls5: () => [
      "backup",
      "backup",
      ["--updated", "/S"]
    ],
    at: -1,
    expectedAt: () => ["--updated", "/S", "--force-run"],
    expectedStatus: /** @type {const} */ ("ready"),
    expectedTransfers: /** @type {const} */ (2),
    includesLogUpdatesApplied: "log.updates.applied"
  },

  settingsUpdateCache: {
    joinSecond: "ousia-update-cache-",
    joinSecondCache: "cache",
    joinSecondDownloads: "Downloads",
    signedUpdateFixture: "win32",
    signedUpdateFixtureSecond: "msi",
    response: "abc",
    pruneUpdateCacheSecond: "0.1.1-rc.4.13",
    expectedTransfers: /** @type {const} */ (2),
    joinSecondOusiaUpdate5zg75O: "Ousia-update-5zg75O",
    joinSecondOusiaUpdateAbcdef: "Ousia-update-abcdef",
    writeFileSyncSecond: "abc",
    joinSecondPersonalTxt: "personal.txt",
    writeFileSyncSecondKeep: "keep",
    removeLegacyDownloadsSecond: "win32",
    removeLegacyDownloadsThird: "x64",
    expectedReaddirSync: () => ["Ousia-update-abcdef"],
    expectedReaddirSync2: () => []
  },

  settingsUpdateAppimage: {
    joinSecond: "ousia-update-appimage-",
    signedUpdateFixture: "linux",
    joinSecondCurrentAppImage: "current.AppImage",
    writeFileSyncSecond: "old",
    writeFileSyncSecondAbc: "abc",
    platform: "linux",
    arch: "x64",
    current: "0.1.1-rc.4.13",
    joinSecondStaged: "staged",
    applicationFailure: () => ({ id: /** @type {const} */ ("error.updates.apply") }),
    expectedReadFileSync: /** @type {const} */ ("old"),
    expectedReadFileSyncAbc: /** @type {const} */ ("abc"),
    expectedRelaunches: /** @type {const} */ (2),
    launchSecond: false
  },

  settingsUpdatePkg: {
    joinSecond: "ousia-update-pkg-",
    signedUpdateFixture: "darwin",
    current: /** @type {const} */ ("0.1.1-rc.4.13"),
    joinSecondRenamedOusiaApp: "Renamed Ousia.app",
    joinSecondContents: "Contents",
    joinThird: "MacOS",
    joinFourth: "Ousia",
    joinThirdInfoPlist: "Info.plist",
    cFBundleIdentifier: "io.ousia.desktop",
    cFBundleExecutable: "Ousia",
    createBundleThird: "old",
    writeFileSyncSecond: "abc",
    platform: "darwin",
    arch: "x64",
    joinSecondStaged: "staged",
    expectedValue: /** @type {const} */ ("--expand-full"),
    expectedReadFileSync: /** @type {const} */ ("abc"),
    applicationFailure: () => ({ id: /** @type {const} */ ("error.updates.apply") }),
    joinSecondIoOusiaDesktopPkg: "io.ousia.desktop.pkg",
    joinThirdPayload: "Payload",
    joinFourthOusiaApp: "Ousia.app",
    createBundleThirdNew: "new",
    expectedTool: /** @type {const} */ ("/usr/bin/codesign"),
    slice: 0,
    sliceSecond: 3,
    expectedSlice: () => ["--verify", "--deep", "--strict"],
    returnedValue: "",
    signature: null,
    revision: "different",
    expectedReadFileSyncOld: /** @type {const} */ ("old"),
    launchSecond: false,
    expectedReadFileSyncNew: /** @type {const} */ ("new"),
    joinThirdRenamedOusiaAppPrevious: "Renamed Ousia.app.previous",
    joinFourthContents: "Contents",
    joinFifth: "MacOS",
    joinSixth: "Ousia"
  },

  settingsUpdateMsi: {
    joinSecond: "ousia-update-msi-",
    signedUpdateFixture: "win32",
    signedUpdateFixtureSecond: "msi",
    writeFileSyncSecond: "abc",
    registration: () => ({ productCode: "{A1234567-BCDE-F012-3456-789ABCDEF012}", upgradeCode: "{B1234567-BCDE-F012-3456-789ABCDEF012}", context: 2 }),
    executable: /** @type {const} */ ("C:\\Program Files\\Ousia\\Ousia.exe"),
    expectedFile: /** @type {const} */ ("C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe"),
    slice: 0,
    sliceSecond: -1,
    expectedSlice: () => ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-EncodedCommand"],
    at: -1,
    toString: /** @type {const} */ ("utf16le"),
    match: () => /\}\s+'([A-Za-z0-9+/=]+)'\s*$/u,
    expectedName: /** @type {const} */ ("Ousia"),
    platform: "win32",
    arch: "x64",
    current: "0.1.1-rc.4.13",
    joinSecondStaged: "staged",
    systemRoot: "C:\\Windows",
    requirePath: ".",
    language: "en",
    name: "Ousia",
    expectedSource: () => /\bConvertTo-Json\b/iu,
    expectedSource2: () => /\bStart-Process\b/iu,
    expectedSource3: () => /\bProductsEx\b/iu,
    expectedSource4: () => /\bComponentPath\b/iu,
    expectedMsiexec: /** @type {const} */ ("C:\\Windows\\System32\\msiexec.exe"),
    expectedReadFileSync: /** @type {const} */ ("abc"),
    expectedSource5: () => /\/quiet\s+\/norestart/iu,
    expectedSource6: () => /\bAPPLICATIONFOLDER=/iu,
    expectedSource7: () => /\bREINSTALLMODE=vamus\b/iu,
    expectedSource8: () => /\bWait\s*=\s*\$true\b/iu,
    expectedSource9: () => /\bGet-FileHash\s+-InputStream\b/iu,
    signature: null,
    upgradeCode: "{C1234567-BCDE-F012-3456-789ABCDEF012}",
    expectedCommands: () => [],
    launchSecond: false,
    expectedMap: () => [false, true],
    expectedMap2: () => [2, 2],
    writeFileSyncSecondTampered: "tampered",
    expectedLength: /** @type {const} */ (2)
  }
};
