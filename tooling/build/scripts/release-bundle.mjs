/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";

import { collectReleaseTarget, signReleaseBundle, verifyReleaseBundle } from "../src/release-bundle.mjs";
import { updateSigner } from "../src/update-signature.mjs";
import messages from "../../messages/src/catalog.cjs";

const [command, input, output, ...extra] = process.argv.slice(2);
if (command === "collect" && input && !output && extra.length === 0) await collectReleaseTarget(input);
else if (command === "sign" && input && output && extra.length === 0) {
  for (const file of await signReleaseBundle(input, output, updateSigner())) console.log(messages.logText("tooling.build.update_signed", file));
} else if (command === "verify" && input && !output && extra.length === 0) await verifyReleaseBundle(input);
else throw new Error(messages.errorText("tooling.invalid", process.argv.slice(2).join(" ")));
