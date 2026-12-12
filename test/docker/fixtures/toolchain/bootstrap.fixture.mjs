/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const bootstrapCases = {
  dockerCommittedSource: {
    temporaryPrefix: "ousia-build-bootstrap-",
    repositoryDirectory: "repository",
    scriptsDirectory: "tooling/automation/docker/scripts",
    bootstrapFilename: "start-build.sh",
    payloadFilename: "payload.txt",
    homeDirectory: "home",
    gitConfigFilename: "gitconfig",
    disableSystemGitConfig: "1",
    gitExecutable: "git",
    initializeRepositoryArguments: () => ["init"],
    buildFixturePath: "docker/fixtures/shell/build.fixture.sh",
    buildScriptFilename: "build.sh",
    committedPayload: "committed\n",
    stageArguments: () => ["add", "."],
    commitArguments: () => ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-m", "fixture"],
    workingTreePayload: "modified\n",
    workspaceDirectory: "workspace",
    shellExecutable: "bash",
    gitMetadataDirectory: ".git",
    expectedBuildOutput: /** @type {const} */ ("committed\n"),
    expectedWorkspacePayload: /** @type {const} */ ("committed\n"),
    rejectedWorkspaceDirectory: "rejected"
  },

  dockerDevelopmentLaunch: {
    executable: /** @type {const} */ ("/fixture/electron"),
    args: () => ["/fixture/application", "--development"],
    container: () => ({ OUSIA_DOCKER_HEADLESS: "1" }),
    linuxPlatform: /** @type {const} */ ("linux"),
    hostEnvironment: () => ({}),
    windowsPlatform: /** @type {const} */ ("win32"),
    macPlatform: /** @type {const} */ ("darwin"),
    displayAddress: ":1",
    disableSandboxArgument: "--no-sandbox",
    virtualDisplayExecutable: "xvfb-run",
    autoDisplayArgument: "-a"
  }
};
