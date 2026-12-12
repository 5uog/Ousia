/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/** @param {string} identity @param {boolean} initialCancellationState */
export function createControlledRuntime(identity, initialCancellationState) {
  const controls = [];
  const runtime = {
    identity: () => identity,
    execute(id) {
      let resolve, reject;
      const promise = new Promise((yes, no) => {
        resolve = yes;
        reject = no;
      });
      const control = { id, resolve, reject, cancelled: initialCancellationState };

      controls.push(control);

      return {
        requestId: id,
        promise,
        cancel() {
          control.cancelled = true;
        }
      };
    },
    async close() {}
  };

  return { runtime, controls };
}
