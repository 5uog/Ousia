/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { DEPENDENCY_DIRECTORY, MANIFEST_PATH } from "../../../repository/config/paths.mjs";
import { NPM_HEADER_PROBE } from "../../config/provisioning.mjs";

const [root, work, npmDirectory, tarName] = process.argv.slice(2);
const require = createRequire(join(npmDirectory, MANIFEST_PATH));
const tar = require(tarName);
const nodeGypDirectory = join(npmDirectory, DEPENDENCY_DIRECTORY, NPM_HEADER_PROBE.package);
const nodeGyp = JSON.parse(readFileSync(join(nodeGypDirectory, MANIFEST_PATH), "utf8"));
const cli = join(nodeGypDirectory, nodeGyp.bin[NPM_HEADER_PROBE.package] ?? nodeGyp.bin);
const version = process.versions.node;
const archiveRoot = `node-v${version}`;
const archiveName = `${archiveRoot}${NPM_HEADER_PROBE.archiveSuffix}`;
const headerPath = NPM_HEADER_PROBE.headerPath;
const fixture = join(root, NPM_HEADER_PROBE.fixture);
const source = join(work, archiveRoot);
const archive = join(work, archiveName);
const cache = join(work, NPM_HEADER_PROBE.cache);
const run = promisify(execFile);

assert.equal(process.platform, "linux");
mkdirSync(dirname(join(source, headerPath)), { recursive: true });
copyFileSync(fixture, join(source, headerPath));
await tar.create({ cwd: work, file: archive, gzip: true }, [archiveRoot]);

const bytes = readFileSync(archive);
const digest = createHash(NPM_HEADER_PROBE.hash).update(bytes).digest("hex");
const requestRoot = `/v${version}/`;
const requests = new Set();
let checksum = digest;
const server = createServer((request, response) => {
  requests.add(request.url);
  if (request.url === `${requestRoot}${archiveName}`) {
    response.end(bytes);
  } else if (request.url === `${requestRoot}${NPM_HEADER_PROBE.checksumFile}`) {
    response.end(`${checksum}  ${archiveName}\n`);
  } else {
    response.writeHead(NPM_HEADER_PROBE.notFound).end();
  }
});

server.listen(NPM_HEADER_PROBE.port, NPM_HEADER_PROBE.address);
await once(server, "listening");
try {
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const args = [cli, "install", `--target=${version}`, `--dist-url=http://${NPM_HEADER_PROBE.address}:${address.port}`, `--devdir=${cache}`];
  const options = {
    cwd: work,
    timeout: NPM_HEADER_PROBE.timeout,
    env: { ...process.env, NO_PROXY: NPM_HEADER_PROBE.address, no_proxy: NPM_HEADER_PROBE.address }
  };
  await run(process.execPath, args, options);
  assert.equal(readFileSync(join(cache, version, headerPath), "utf8"), readFileSync(fixture, "utf8"));
  assert.ok(requests.has(`${requestRoot}${archiveName}`));
  assert.ok(requests.has(`${requestRoot}${NPM_HEADER_PROBE.checksumFile}`));

  checksum = "0".repeat(digest.length);
  await assert.rejects(run(process.execPath, args, options), /checksum.*not match|checksum.*mismatch/i);
} finally {
  server.closeAllConnections();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve(undefined)));
}
