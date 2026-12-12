/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ApplicationFailure } from "../fixtures/settings/diagnostics.fixture.mjs";

/** @param {typeof import("../fixtures/settings/theme/presets-and-background.fixture.mjs").presetsAndBackgroundCases.settingsBackgroundPreviewReuse} samples @param {ArrayBuffer} png @param {ArrayBuffer} bytes */
export function createAppearancePreviewMock(samples, png, bytes) {
  const slots = [];
  const pending = [];
  const drawn = [];
  const revoked = [];
  const failures = [];
  let cursor = 0;
  let id = samples.id;
  const canvasDraws = [];
  let reads = 0;
  let chunks = 0;
  let rejectRead = false;
  let nextUrl = 0;
  let deferredDecode;
  const react = {
    useRef(initial) {
      const index = cursor++;
      return slots[index] ??= { current: initial };
    },
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [
        slots[index],
        (value) => {
          slots[index] = value;
        }
      ];
    },
    useEffect(effect, dependencies) {
      const index = cursor++;
      const previous = slots[index];
      if (previous && dependencies.every((value, offset) => Object.is(value, previous.dependencies[offset]))) return;
      pending.push({ index, effect, dependencies });
    }
  };
  const substitutions = {
    react,
    "./binary-transfer": {
      sendBinary: () => undefined
    },
    "../state/transport": {
      reportIconFailure(error, reason) {
        failures.push({ error, reason });
      },
      desktop: {
        async readSplashImage() {
          reads += 1;
          if (rejectRead) throw new ApplicationFailure(samples.applicationFailure());
          return {
            ok: samples.ok,
            value: { id, byteLength: bytes.byteLength }
          };
        },
        async readSplashImageChunk() {
          chunks += 1;
          return { ok: samples.ok, value: bytes.slice(samples.slice) };
        },
        async reportClientFailure(failure) {
          failures.push(failure);
        }
      }
    },
    "../icons/crop": {
      drawIconCrop(canvas, _bitmap, _crop, target) {
        canvasDraws.push({ width: canvas.width, height: canvas.height, target });
        drawn.push(target);
        return true;
      }
    },
    "./image-source": {
      async loadImageSource() {
        return samples.returnedValue();
      },
      closeImageSource() {}
    }
  };

  class Image {
    async decode() {
      if (deferredDecode) await deferredDecode;
    }
  }

  const document = {
    createElement: () => ({
      toBlob: (complete) => complete(new Blob([png]))
    })
  };
  const urls = {
    createObjectURL: () => `blob:fixture/${++nextUrl}`,
    revokeObjectURL: (url) => revoked.push(url)
  };

  /** @param {typeof import("../../../../src/ui/client/images/appearance-image.js").useAppearanceImage} useAppearanceImage */
  function render(useAppearanceImage, assetId, target) {
    id = assetId;
    cursor = samples.cursor;
    const result = useAppearanceImage(assetId, samples.splashImageField, target);
    const effects = pending.splice(samples.splice);
    for (const { index } of effects) slots[index]?.cleanup?.();
    for (const { index, effect, dependencies } of effects) slots[index] = { dependencies, cleanup: effect() };
    return result;
  }

  function delayDecode() {
    /** @type {(() => void) | undefined} */
    let finish;
    deferredDecode = new Promise((resolve) => {
      finish = () => resolve(undefined);
    });
    return () => {
      finish();
      deferredDecode = undefined;
    };
  }

  return {
    substitutions,
    document,
    Image,
    urls,
    render,
    delayDecode,
    drawn,
    revoked,
    failures,
    canvasDraws,
    get reads() {
      return reads;
    },
    get chunks() {
      return chunks;
    },
    setRejectRead(value) {
      rejectRead = value;
    }
  };
}
