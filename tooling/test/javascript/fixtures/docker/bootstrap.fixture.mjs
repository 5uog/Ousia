/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const bootstrapCases = {
  dockerCommittedSource: {
    joinSecond: "ousia-build-bootstrap-",
    joinSecondRepository: "repository",
    joinSecondScripts: "tooling/docker/scripts",
    joinSecondStartBuildSh: "start-build.sh",
    joinSecondPayloadTxt: "payload.txt",
    joinSecondHome: "home",
    joinSecondGitconfig: "gitconfig",
    gITCONFIGNOSYSTEM: "1",
    execFileSync: "git",
    git: () => ["init"],
    joinThird: "docker/shell/build.fixture.sh",
    joinSecondBuildSh: "build.sh",
    writeFileSyncSecond: "committed\n",
    git2: () => ["add", "."],
    git3: () => ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-m", "fixture"],
    writeFileSyncSecond2: "modified\n",
    joinSecondWorkspace: "workspace",
    spawnSync: "bash",
    joinSecondGit: ".git",
    expectedStdout: /** @type {const} */ ("committed\n"),
    expectedReadFileSync: /** @type {const} */ ("committed\n"),
    joinSecondRejected: "rejected"
  },

  dockerDevelopmentLaunch: {
    executable: /** @type {const} */ ("/fixture/electron"),
    args: () => ["/fixture/application", "--development"],
    container: () => ({ OUSIA_DOCKER_HEADLESS: "1" }),
    developmentElectronCommandThird: /** @type {const} */ ("linux"),
    developmentElectronCommandFourth: () => ({}),
    developmentElectronCommandThirdWin32: /** @type {const} */ ("win32"),
    developmentElectronCommandThirdDarwin: /** @type {const} */ ("darwin"),
    dISPLAY: ":1",
    argsNoSandbox: "--no-sandbox",
    executableXvfbRun: "xvfb-run",
    argsA: "-a"
  }
};
