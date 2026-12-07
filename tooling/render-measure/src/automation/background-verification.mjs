/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/* global window, document, getComputedStyle, createImageBitmap */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { absolute } from "../../../repository/src/paths.mjs";
import { AUTOMATION } from "../../config/automation.mjs";
import { CAPTURE } from "../../config/contract.mjs";

// Executed in the actual Renderer, outside the timed capture interval.
export async function inspectBackground(bridge, variant, bytes, expectedId, mime, sourceMime) {
  const api = Reflect.get(window, bridge);
  const result = await api.readThemeBackground();
  const css = getComputedStyle(document.body, "::after").backgroundImage;
  if (!result.ok) return { state: "read-failed", error: result.error };
  if (variant === "none") return { state: result.value === null && expectedId === null && css === "none" ? "verified" : "mismatch", id: result.value?.id ?? null, css };
  const metadata = result.value;
  if (!metadata || metadata.id !== expectedId || !Number.isSafeInteger(metadata.byteLength) || metadata.byteLength <= 0) return { state: "invalid-asset", metadata, expectedId };
  const localUrl = /^url\(["']?(blob:[^"')]+)["']?\)$/u.exec(css)?.[1];
  if (!localUrl) return { state: "missing-projection", css };
  const digest = async (data) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", data)), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const stored = new Uint8Array(metadata.byteLength);
  for (let offset = 0; offset < stored.length;) {
    const chunk = await api.readThemeBackgroundChunk({ id: metadata.id, offset });
    if (!chunk.ok || !(chunk.value instanceof ArrayBuffer) || chunk.value.byteLength === 0 || chunk.value.byteLength > stored.length - offset) return { state: "invalid-chunk", id: metadata.id, offset, error: chunk.error };
    stored.set(new Uint8Array(chunk.value), offset);
    offset += chunk.value.byteLength;
  }
  const fixture = Uint8Array.from(bytes);
  const blob = await (await fetch(localUrl)).blob();
  const fixtureSha256 = await digest(fixture), storedSha256 = await digest(stored), renderedSha256 = await digest(await blob.arrayBuffer());
  const gif = sourceMime !== mime || variant === "gif";
  const storedMatches = gif ? stored.length > fixture.length && await digest(stored.subarray(stored.length - fixture.length)) === fixtureSha256 : storedSha256 === renderedSha256;
  const evidence = { id: metadata.id, byteLength: stored.length, fixtureSha256, storedSha256, renderedSha256, type: blob.type, storedMatches };
  if (!storedMatches || blob.type !== mime) return { ...evidence, state: "mismatch" };
  if (variant === "gif") return { ...evidence, state: renderedSha256 === fixtureSha256 ? "verified" : "mismatch" };
  const pixels = async (bitmap) => {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(bitmap, 0, 0);
    return { width: bitmap.width, height: bitmap.height, sha256: await digest(context.getImageData(0, 0, bitmap.width, bitmap.height).data) };
  };
  const source = async () => {
    if (!gif) return createImageBitmap(new Blob([fixture], { type: sourceMime }));
    const Decoder = Reflect.get(window, "ImageDecoder");
    const decoder = new Decoder({ data: fixture.buffer, type: sourceMime, preferAnimation: true });
    try {
      await decoder.tracks.ready;
      await decoder.completed;
      const { image, complete } = await decoder.decode({ frameIndex: 0, completeFramesOnly: true });
      try {
        if (!complete) return null;
        return await createImageBitmap(image);
      } finally {
        image.close();
      }
    } finally {
      decoder.close();
    }
  };
  const expected = await source();
  if (!expected) return { ...evidence, state: "incomplete-gif-frame" };
  try {
    const actual = await createImageBitmap(blob);
    try {
      const expectedPixels = await pixels(expected), actualPixels = await pixels(actual);
      return { ...evidence, expectedPixels, actualPixels, state: expectedPixels && actualPixels && JSON.stringify(expectedPixels) === JSON.stringify(actualPixels) ? "verified" : "mismatch" };
    } finally {
      actual.close();
    }
  } finally {
    expected.close();
  }
}

/** @param {Electron.WebContents} contents @param {string} variant @param {string | null} id */
export function verifyBackground(contents, variant, id) {
  const bytes = variant === "none" ? [] : [...readFileSync(absolute(join(CAPTURE.fixtures, AUTOMATION.backgroundFiles[variant])))];
  const args = [AUTOMATION.bridge, variant, bytes, id, AUTOMATION.fixtureMime[variant] ?? null, AUTOMATION.fixtureMime[variant === "gif-still" ? "gif" : variant] ?? null];
  return contents.executeJavaScript(`(${inspectBackground.toString()})(...${JSON.stringify(args)})`);
}
